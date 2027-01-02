const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { openDb } = require('./db');
const { getSecret } = require('./middleware/auth');
const { createCitySync, refreshSamples } = require('./lib/eventStore');

const SITE = path.join(__dirname, '..', 'client', 'dist');

/** Builds the server without listening, so tests can run it on a spare port with a throwaway database. */
function createApp({ db = openDb(), env = process.env, fetchImpl, siteDir = SITE, log = console } = {}) {
  getSecret(env); // fail at start, not at the first sign-in
  const app = express();
  app.disable('x-powered-by');
  // Behind a host's proxy, trust one hop so limits apply per visitor.
  if (env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

  app.locals.db = db;
  app.locals.samples = env.SAMPLE_EVENTS ? env.SAMPLE_EVENTS === 'true' : env.NODE_ENV !== 'production';
  app.locals.syncCity = createCitySync(db, { fetchImpl, enabled: env.CITY_EVENTS !== 'false', log });
  refreshSamples(db, app.locals.samples);

  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    next();
  });
  // Only needed when the site is served from another address.
  if (env.CLIENT_URL) app.use('/api', cors({ origin: env.CLIENT_URL }));

  // Stripe signs the raw body, so this must come before the JSON parser.
  app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
  app.use(express.json({ limit: '50kb' }));

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/events', require('./routes/events'));
  app.use('/api/rsvps', require('./routes/rsvps'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/calendar', require('./routes/calendar'));
  app.use('/api/organizer', require('./routes/organizer'));
  app.use('/api/payments', require('./routes/payments'));
  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  if (fs.existsSync(path.join(siteDir, 'index.html'))) {
    app.use(express.static(siteDir, { index: false }));
    // A missing script or picture should be a 404, not the home page.
    app.get('*', (req, res, next) => (path.extname(req.path) ? next() : res.sendFile(path.join(siteDir, 'index.html'))));
  }

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request was not valid JSON' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large' });
    log.error(err.stack);
    res.status(500).json({ error: 'Something went wrong on our side' });
  });
  return app;
}

module.exports = { createApp };
