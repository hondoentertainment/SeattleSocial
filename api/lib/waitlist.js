const { seattleNow, formatDay } = require('./dates');

/**
 * Gives open spots to the people waiting, first come first served. Someone who asked for more spots than
 * are open keeps their place, and the next person who fits goes ahead. Call it inside a transaction.
 */
function fillFromWaitlist(db, eventId) {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
  if (!event || !event.is_published || event.start_time <= seattleNow()) return;
  let left = event.capacity > 0 ? event.capacity - event.tickets_sold : Infinity;
  for (const row of db.prepare('SELECT * FROM waitlist WHERE event_id = ? ORDER BY id').all(eventId)) {
    if (row.spots > left) continue;
    left -= row.spots;
    db.prepare('INSERT INTO rsvps (user_id, event_id, ticket_count) VALUES (?, ?, ?)').run(row.user_id, eventId, row.spots);
    db.prepare('UPDATE events SET tickets_sold = tickets_sold + ? WHERE id = ?').run(row.spots, eventId);
    db.prepare('DELETE FROM waitlist WHERE id = ?').run(row.id);
    db.prepare("INSERT INTO notifications (user_id, type, title, message, event_id) VALUES (?, 'waitlist_in', ?, ?, ?)")
      .run(row.user_id, 'A spot opened and you got it',
        `You're now going to ${event.title}, ${formatDay(event.start_time)}. If you can't make it, give the spot up so the next person gets it.`, eventId);
  }
}

/** A member's waits for events that haven't started, with their place in each line. */
function getWaits(db, userId) {
  return db.prepare(`
    SELECT w.event_id AS eventId, w.spots, e.title, e.start_time AS startTime,
      (SELECT COUNT(*) FROM waitlist a WHERE a.event_id = w.event_id AND a.id <= w.id) AS place
    FROM waitlist w JOIN events e ON e.id = w.event_id WHERE w.user_id = ? AND e.start_time > ? ORDER BY e.start_time
  `).all(userId, seattleNow());
}

module.exports = { fillFromWaitlist, getWaits };
