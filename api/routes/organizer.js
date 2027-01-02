const express = require('express');
const { randomUUID } = require('crypto');
const { requireAuth } = require('../middleware/auth');
const { readEventInput } = require('../lib/eventInput');
const { toEvent, removeEvent, notifyGoing } = require('../lib/eventStore');
const { fillFromWaitlist } = require('../lib/waitlist');
const { seattleNow, formatDay } = require('../lib/dates');

const router = express.Router();
router.use(requireAuth);

const getRow = (db, id) => db.prepare('SELECT * FROM events WHERE id = ?').get(id);

/** Loads the event into req.event, only for the member who runs it. */
router.param('id', (req, res, next, id) => {
  const row = getRow(req.app.locals.db, id);
  if (!row || row.source !== 'member' || row.organizer_id !== String(req.user.id)) {
    return res.status(404).json({ error: 'Event not found, or you are not its organizer' });
  }
  req.event = row;
  next();
});

router.get('/events', (req, res) => {
  const { db } = req.app.locals;
  const id = String(req.user.id);
  const rows = db.prepare("SELECT * FROM events WHERE organizer_id = ? AND source = 'member' ORDER BY start_time DESC").all(id);
  const now = seattleNow();
  res.json({
    events: rows.map(toEvent),
    stats: {
      totalEvents: rows.length,
      upcomingEvents: rows.filter(e => e.is_published && e.start_time > now).length,
      totalGoing: rows.reduce((sum, e) => sum + e.tickets_sold, 0),
      expectedAtDoor: rows.reduce((sum, e) => sum + e.tickets_sold * (e.price || 0), 0)
    }
  });
});

router.post('/events', (req, res) => {
  const { db } = req.app.locals;
  const { event, error } = readEventInput(req.body);
  if (error) return res.status(400).json({ error });
  if (event.end_time <= seattleNow()) return res.status(400).json({ error: 'That time has already passed' });
  const row = {
    ...event, id: `evt_${randomUUID()}`, organizer_id: String(req.user.id), organizer_name: req.user.name,
    venue_id: '', source: 'member'
  };
  const columns = Object.keys(row);
  db.prepare(`INSERT INTO events (${columns.join(', ')}) VALUES (${columns.map(c => `@${c}`).join(', ')})`).run(row);
  res.status(201).json({ event: toEvent(getRow(db, row.id)) });
});

router.put('/events/:id', (req, res) => {
  const { db } = req.app.locals;
  const before = req.event;
  const { event, error } = readEventInput(req.body);
  if (error) return res.status(400).json({ error });
  if (event.capacity > 0 && event.capacity < before.tickets_sold) {
    return res.status(409).json({ error: `${before.tickets_sold} spots are already taken, so capacity can't go below that` });
  }
  db.transaction(() => {
    db.prepare(`UPDATE events SET ${Object.keys(event).map(c => `${c} = @${c}`).join(', ')} WHERE id = @id`)
      .run({ ...event, id: before.id });
    if (event.start_time !== before.start_time || event.venue_name !== before.venue_name) {
      notifyGoing(db, before.id, 'event_changed', `${event.title} has changed`,
        `Now ${formatDay(event.start_time)} at ${event.venue_name}. Open the event for the details.`);
    }
    fillFromWaitlist(db, before.id); // a bigger capacity can let people in
  })();
  res.json({ event: toEvent(getRow(db, before.id)) });
});

router.put('/events/:id/published', (req, res) => {
  const { db } = req.app.locals;
  if (typeof req.body.isPublished !== 'boolean') return res.status(400).json({ error: 'isPublished must be true or false' });
  // Hiding an event would strand people who plan to go. Deleting it tells them.
  if (!req.body.isPublished && req.event.tickets_sold > 0) {
    return res.status(409).json({ error: 'People are already going. Delete the event to call it off and let them know.' });
  }
  db.prepare('UPDATE events SET is_published = ? WHERE id = ?').run(req.body.isPublished ? 1 : 0, req.event.id);
  res.json({ event: toEvent(getRow(db, req.event.id)) });
});

/** Who is coming, by name only. Email addresses stay private. */
function getGuests(db, eventId) {
  const waiting = db.prepare('SELECT u.name, w.spots FROM waitlist w JOIN users u ON u.id = w.user_id WHERE w.event_id = ? ORDER BY w.id').all(eventId);
  const guests = db.prepare(`
    SELECT r.id, u.name, r.ticket_count AS spots, r.arrived FROM rsvps r JOIN users u ON u.id = r.user_id
    WHERE r.event_id = ? ORDER BY u.name COLLATE NOCASE, r.id
  `).all(eventId);
  return { guests, waiting };
}

router.get('/events/:id/guests', (req, res) => {
  const { db } = req.app.locals;
  res.json({ event: toEvent(req.event), ...getGuests(db, req.event.id) });
});

router.put('/events/:id/guests/:rsvpId', (req, res) => {
  const { db } = req.app.locals;
  const { arrived } = req.body;
  const rsvp = db.prepare('SELECT * FROM rsvps WHERE id = ? AND event_id = ?').get(req.params.rsvpId, req.event.id);
  if (!rsvp) return res.status(404).json({ error: 'That guest is no longer on the list' });
  if (!Number.isInteger(arrived) || arrived < 0 || arrived > rsvp.ticket_count) {
    return res.status(400).json({ error: `Choose between 0 and ${rsvp.ticket_count}` });
  }
  db.prepare('UPDATE rsvps SET arrived = ? WHERE id = ?').run(arrived, rsvp.id);
  res.json({ event: toEvent(req.event), ...getGuests(db, req.event.id) });
});

router.delete('/events/:id', (req, res) => {
  removeEvent(req.app.locals.db, req.event, `The organizer called off the event on ${formatDay(req.event.start_time)}.`);
  res.json({ deleted: true });
});

module.exports = router;
