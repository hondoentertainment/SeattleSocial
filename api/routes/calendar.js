const express = require('express');
const { toEvent } = require('../lib/eventStore');
const { toCalendarFeed } = require('../lib/ics');

const router = express.Router();

/** Calendar apps can't sign in, so the long random key in the address is what protects it. */
router.get('/:key.ics', (req, res) => {
  const { db } = req.app.locals;
  const user = db.prepare('SELECT id FROM users WHERE calendar_key = ?').get(req.params.key);
  if (!user) return res.status(404).type('text/plain').send('This calendar link is no longer in use.');
  const rows = db.prepare(`
    SELECT * FROM events WHERE id IN (SELECT event_id FROM rsvps WHERE user_id = @id)
      OR (organizer_id = CAST(@id AS TEXT) AND source = 'member' AND is_published = 1)
    ORDER BY start_time
  `).all({ id: user.id });
  res.set('Cache-Control', 'private, no-cache').type('text/calendar').send(toCalendarFeed(rows.map(toEvent)));
});

module.exports = router;
