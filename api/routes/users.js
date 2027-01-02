const express = require('express');
const { randomBytes } = require('crypto');
const { requireAuth } = require('../middleware/auth');
const { toEvent } = require('../lib/eventStore');
const { publicUser } = require('../lib/users');
const { CATEGORIES } = require('../lib/constants');
const { seattleNow, addDays, formatDay } = require('../lib/dates');

const router = express.Router();
router.use(requireAuth);

router.get('/saved', (req, res) => {
  const rows = req.app.locals.db.prepare(`
    SELECT e.* FROM saved_events s JOIN events e ON e.id = s.event_id
    WHERE s.user_id = ? AND e.is_published = 1 ORDER BY e.start_time
  `).all(req.user.id);
  res.json({ events: rows.map(toEvent) });
});

router.put('/saved/:eventId', (req, res) => {
  const { db } = req.app.locals;
  if (!db.prepare('SELECT 1 FROM events WHERE id = ? AND is_published = 1').get(req.params.eventId)) {
    return res.status(404).json({ error: 'Event not found' });
  }
  db.prepare('INSERT OR IGNORE INTO saved_events (user_id, event_id) VALUES (?, ?)').run(req.user.id, req.params.eventId);
  res.json({ saved: true });
});

router.delete('/saved/:eventId', (req, res) => {
  req.app.locals.db.prepare('DELETE FROM saved_events WHERE user_id = ? AND event_id = ?').run(req.user.id, req.params.eventId);
  res.json({ saved: false });
});

/** Reminders are written when someone looks, for events that start within a day. There is no email or push. */
function addReminders(db, userId) {
  const now = seattleNow();
  const due = db.prepare(`
    SELECT e.* FROM rsvps r JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? AND e.start_time > ? AND e.start_time <= ?
      AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = r.user_id AND n.event_id = e.id AND n.type = 'event_reminder')
  `).all(userId, now, addDays(now, 1));
  const insert = db.prepare("INSERT INTO notifications (user_id, type, title, message, event_id) VALUES (?, 'event_reminder', ?, ?, ?)");
  for (const e of due) insert.run(userId, 'Coming up', `${e.title} is ${formatDay(e.start_time)} at ${e.venue_name}`, e.id);
}

router.get('/notifications', (req, res) => {
  const { db } = req.app.locals;
  addReminders(db, req.user.id);
  const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(req.user.id);
  res.json({
    notifications: rows.map(n => ({
      id: n.id, type: n.type, title: n.title, message: n.message, eventId: n.event_id || undefined,
      isRead: Boolean(n.is_read), createdAt: `${n.created_at.replace(' ', 'T')}Z`
    }))
  });
});

router.post('/notifications/read', (req, res) => {
  req.app.locals.db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ read: true });
});

const newKey = (db, userId) => {
  const key = randomBytes(24).toString('base64url');
  db.prepare('UPDATE users SET calendar_key = ? WHERE id = ?').run(key, userId);
  return key;
};

router.get('/calendar', (req, res) => {
  const key = req.user.calendar_key || newKey(req.app.locals.db, req.user.id);
  res.json({ path: `/api/calendar/${key}.ics` });
});

/** Replaces the address, so anyone holding the old one loses access. */
router.post('/calendar/reset', (req, res) => {
  res.json({ path: `/api/calendar/${newKey(req.app.locals.db, req.user.id)}.ics` });
});

router.put('/profile', (req, res) => {
  const { db } = req.app.locals;
  const { name, neighborhood, bio, interests } = req.body;
  const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : null);
  if (name !== undefined && !clean(name, 80)) return res.status(400).json({ error: 'Name cannot be empty' });
  const picked = Array.isArray(interests) ? JSON.stringify(CATEGORIES.filter(c => interests.includes(c))) : null;
  db.prepare(`
    UPDATE users SET name = COALESCE(?, name), neighborhood = COALESCE(?, neighborhood),
      bio = COALESCE(?, bio), interests = COALESCE(?, interests) WHERE id = ?
  `).run(clean(name, 80), clean(neighborhood, 60), clean(bio, 500), picked, req.user.id);
  res.json({ user: publicUser(db, db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

module.exports = router;
