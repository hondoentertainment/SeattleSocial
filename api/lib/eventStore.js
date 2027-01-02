const { getSampleEvents } = require('./sampleEvents');
const { fetchCityEvents } = require('./cityEvents');
const { seattleNow, formatDay } = require('./dates');

const HOUR = 3600000;

/** The shape the site uses. */
function toEvent(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    organizerName: row.organizer_name,
    venue: { name: row.venue_name, address: row.venue_address, neighborhood: row.venue_neighborhood },
    startTime: row.start_time,
    endTime: row.end_time,
    allDay: Boolean(row.all_day),
    category: row.category,
    price: row.price,
    capacity: row.capacity,
    going: row.tickets_sold,
    imageUrl: row.image_url,
    tags: JSON.parse(row.tags || '[]'),
    source: row.source,
    url: row.url || undefined,
    isPublished: Boolean(row.is_published)
  };
}

function upsert(db, event, source) {
  db.prepare(`
    INSERT INTO events (
      id, title, description, organizer_id, organizer_name, venue_id, venue_name, venue_address,
      venue_neighborhood, start_time, end_time, all_day, category, price, capacity, tags, source, url
    ) VALUES (
      @id, @title, @description, @source, @organizer, @id, @venue, '',
      @neighborhood, @startTime, @endTime, @allDay, @category, @price, @capacity, @tags, @source, @url
    )
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title, description = excluded.description, organizer_name = excluded.organizer_name,
      venue_name = excluded.venue_name, venue_neighborhood = excluded.venue_neighborhood,
      start_time = excluded.start_time, end_time = excluded.end_time, all_day = excluded.all_day,
      category = excluded.category, price = excluded.price, capacity = excluded.capacity,
      tags = excluded.tags, url = excluded.url
  `).run({
    url: '', ...event, source, allDay: event.allDay ? 1 : 0, tags: JSON.stringify(event.tags)
  });
}

/** Tells everyone who is going or waiting. */
function notifyGoing(db, eventId, type, title, message, { keepLink = true } = {}) {
  db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, event_id)
    SELECT user_id, @type, @title, @message, @link FROM rsvps WHERE event_id = @eventId
    UNION SELECT user_id, @type, @title, @message, @link FROM waitlist WHERE event_id = @eventId
  `).run({ type, title, message, link: keepLink ? eventId : null, eventId });
}

/** Deletes an event with everything that points at it, telling the people who were going. */
function removeEvent(db, event, reason) {
  db.transaction(() => {
    if (reason && event.end_time > seattleNow()) {
      notifyGoing(db, event.id, 'event_cancelled', `${event.title} is off`, reason, { keepLink: false });
    }
    db.prepare('UPDATE notifications SET event_id = NULL WHERE event_id = ?').run(event.id);
    db.prepare('DELETE FROM rsvps WHERE event_id = ?').run(event.id);
    db.prepare('DELETE FROM waitlist WHERE event_id = ?').run(event.id);
    db.prepare('DELETE FROM saved_events WHERE event_id = ?').run(event.id);
    db.prepare('DELETE FROM events WHERE id = ?').run(event.id);
  })();
}

/** Adds the sample events, and moves each one forward once it has passed. */
function refreshSamples(db, enabled, now = new Date()) {
  const current = new Map(db.prepare("SELECT * FROM events WHERE source = 'sample'").all().map(e => [e.id, e]));
  const wanted = enabled ? getSampleEvents(now) : [];
  const ids = new Set(wanted.map(e => e.id));
  for (const [id, row] of current) {
    if (!ids.has(id) || row.end_time < seattleNow(now)) { removeEvent(db, row); current.delete(id); }
  }
  for (const event of wanted) if (!current.has(event.id)) upsert(db, event, 'sample');
}

function storeCityEvents(db, { events, complete }, now = new Date()) {
  db.transaction(() => {
    for (const event of events) upsert(db, event, 'city');
    // An empty or cut-off answer is not proof that an event was called off.
    if (!complete || events.length === 0) return;
    const listed = new Set(events.map(e => e.id));
    const today = `${seattleNow(now).slice(0, 10)}T00:00`;
    for (const row of db.prepare("SELECT * FROM events WHERE source = 'city' AND start_time >= ?").all(today)) {
      if (!listed.has(row.id)) {
        removeEvent(db, row, `The city no longer lists it for ${formatDay(row.start_time)}. Check with the organizer.`);
      }
    }
  })();
}

/** Keeps city events fresh: every 6 hours, or 15 minutes after a failure. */
function createCitySync(db, { fetchImpl, enabled = true, log = console } = {}) {
  let nextAt = 0;
  let running = null;
  return function sync(now = new Date()) {
    if (!enabled || running || now.getTime() < nextAt) return running || Promise.resolve();
    running = fetchCityEvents(fetchImpl, now)
      .then(result => { storeCityEvents(db, result, now); nextAt = now.getTime() + 6 * HOUR; })
      .catch(err => { nextAt = now.getTime() + HOUR / 4; log.warn(`City events not refreshed: ${err.message}`); })
      .finally(() => { running = null; });
    return running;
  };
}

module.exports = { toEvent, removeEvent, notifyGoing, refreshSamples, storeCityEvents, createCitySync };
