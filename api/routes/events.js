const express = require('express');
const { optionalAuth } = require('../middleware/auth');
const { toEvent, refreshSamples } = require('../lib/eventStore');
const { seattleNow } = require('../lib/dates');

const router = express.Router();

/** Everything published that has not ended yet, soonest first. The site filters and sorts the list itself. */
router.get('/', (req, res) => {
  const { db, syncCity, samples } = req.app.locals;
  syncCity(); // refreshes in the background when it is due
  refreshSamples(db, samples);
  const rows = db.prepare(
    'SELECT * FROM events WHERE is_published = 1 AND end_time > ? ORDER BY start_time, title'
  ).all(seattleNow());
  res.json({ events: rows.map(toEvent) });
});

router.get('/:id', optionalAuth, (req, res) => {
  const row = req.app.locals.db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  // Drafts are visible to their organizer only.
  if (!row || (!row.is_published && row.organizer_id !== String(req.user?.id))) {
    return res.status(404).json({ error: 'Event not found' });
  }
  res.json({ event: toEvent(row) });
});

module.exports = router;
