const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { toEvent } = require('../lib/eventStore');
const { fillFromWaitlist, getWaits } = require('../lib/waitlist');
const { seattleNow, formatDay } = require('../lib/dates');

const router = express.Router();
const MAX_SPOTS = 10;
const SPOTS_ERROR = `Choose between 1 and ${MAX_SPOTS} spots`;
const isSpots = n => Number.isInteger(n) && n >= 1 && n <= MAX_SPOTS;

router.use(requireAuth);

const toRsvp = row => ({
  eventId: row.id,
  spots: row.ticket_count,
  // Nothing is charged here. Paid events are paid to the organizer.
  dueAtDoor: (row.price || 0) * row.ticket_count,
  event: toEvent(row)
});

const SELECT = 'SELECT e.*, r.ticket_count FROM rsvps r JOIN events e ON e.id = r.event_id WHERE r.user_id = ?';

router.get('/', (req, res) => {
  const rows = req.app.locals.db.prepare(`${SELECT} ORDER BY e.start_time`).all(req.user.id);
  res.json({ rsvps: rows.map(toRsvp), waits: getWaits(req.app.locals.db, req.user.id) });
});

router.post('/', (req, res) => {
  const { db } = req.app.locals;
  const { eventId, spots = 1 } = req.body;
  if (typeof eventId !== 'string') return res.status(400).json({ error: 'eventId is required' });
  if (!isSpots(spots)) return res.status(400).json({ error: SPOTS_ERROR });

  const problem = db.transaction(() => {
    const event = db.prepare('SELECT * FROM events WHERE id = ? AND is_published = 1').get(eventId);
    if (!event) return [404, 'Event not found'];
    if (event.end_time <= seattleNow()) return [409, 'This event has ended'];
    if (db.prepare('SELECT 1 FROM rsvps WHERE user_id = ? AND event_id = ?').get(req.user.id, eventId)) {
      return [409, 'You are already going to this event'];
    }
    // Capacity 0 means the organizer set no limit.
    const left = event.capacity - event.tickets_sold;
    if (event.capacity > 0 && spots > left) {
      return [409, left > 0 ? `Only ${left} ${left === 1 ? 'spot' : 'spots'} left` : 'This event is full'];
    }
    db.prepare('INSERT INTO rsvps (user_id, event_id, ticket_count) VALUES (?, ?, ?)').run(req.user.id, eventId, spots);
    db.prepare('UPDATE events SET tickets_sold = tickets_sold + ? WHERE id = ?').run(spots, eventId);
    db.prepare('DELETE FROM waitlist WHERE user_id = ? AND event_id = ?').run(req.user.id, eventId);
    db.prepare("INSERT INTO notifications (user_id, type, title, message, event_id) VALUES (?, 'rsvp_confirmed', ?, ?, ?)")
      .run(req.user.id, "You're on the list", `${event.title}, ${formatDay(event.start_time)}`, eventId);
    return null;
  })();
  if (problem) return res.status(problem[0]).json({ error: problem[1] });

  res.status(201).json({ rsvp: toRsvp(db.prepare(`${SELECT} AND e.id = ?`).get(req.user.id, eventId)) });
});

/** Waits for a spot on a full event. Spots are handed out as soon as they open. */
router.put('/waitlist/:eventId', (req, res) => {
  const { db } = req.app.locals;
  const { eventId } = req.params;
  const { spots = 1 } = req.body;
  if (!isSpots(spots)) return res.status(400).json({ error: SPOTS_ERROR });
  const event = db.prepare('SELECT * FROM events WHERE id = ? AND is_published = 1').get(eventId);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  if (event.start_time <= seattleNow()) return res.status(409).json({ error: 'This event has already started' });
  if (db.prepare('SELECT 1 FROM rsvps WHERE user_id = ? AND event_id = ?').get(req.user.id, eventId)) {
    return res.status(409).json({ error: 'You are already going to this event' });
  }
  if (event.capacity === 0 || event.capacity - event.tickets_sold >= spots) {
    return res.status(409).json({ error: 'There is room now, so you can sign up straight away' });
  }
  if (event.capacity < spots) return res.status(409).json({ error: `This event only holds ${event.capacity}` });
  // Changing the number of spots keeps your place.
  db.prepare('INSERT INTO waitlist (user_id, event_id, spots) VALUES (?, ?, ?) ON CONFLICT(user_id, event_id) DO UPDATE SET spots = excluded.spots')
    .run(req.user.id, eventId, spots);
  res.json({ waits: getWaits(db, req.user.id) });
});

router.delete('/waitlist/:eventId', (req, res) => {
  const { db } = req.app.locals;
  db.prepare('DELETE FROM waitlist WHERE user_id = ? AND event_id = ?').run(req.user.id, req.params.eventId);
  res.json({ waits: getWaits(db, req.user.id) });
});

router.delete('/:eventId', (req, res) => {
  const { db } = req.app.locals;
  const problem = db.transaction(() => {
    const rsvp = db.prepare('SELECT * FROM rsvps WHERE user_id = ? AND event_id = ?').get(req.user.id, req.params.eventId);
    if (!rsvp) return [404, 'You are not signed up for this event'];
    if (rsvp.arrived > 0) return [409, 'The host has already checked you in'];
    db.prepare('DELETE FROM rsvps WHERE id = ?').run(rsvp.id);
    db.prepare('UPDATE events SET tickets_sold = MAX(0, tickets_sold - ?) WHERE id = ?').run(rsvp.ticket_count, rsvp.event_id);
    fillFromWaitlist(db, rsvp.event_id);
    return null;
  })();
  if (problem) return res.status(problem[0]).json({ error: problem[1] });
  res.json({ cancelled: true });
});

module.exports = router;
