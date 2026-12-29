const { createApp } = require('../app');
const { openDb } = require('../db');
const { seattleNow, addDays } = require('../lib/dates');

const quiet = { warn() {}, error() {} };

/** Starts the real server on a spare port with an empty in-memory database. */
async function start(t, options = {}) {
  const db = options.db || openDb(':memory:');
  const app = createApp({ db, env: { CITY_EVENTS: 'false', SAMPLE_EVENTS: 'false', ...options.env }, log: quiet, ...options.app });
  const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  t.after(() => { server.close(); server.closeAllConnections(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { body, token, headers } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
    });
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data, headers: res.headers };
  };
  let n = 0;
  const signUp = async (name = 'Sam') => {
    const { data } = await call('POST', '/api/auth/register', { body: { name, email: `person${++n}@example.com`, password: 'long enough' } });
    return data.token;
  };
  return { app, db, base, call, signUp };
}

const inDays = (days, time = '19:00') => `${addDays(seattleNow(), days).slice(0, 10)}T${time}`;

const eventForm = (over = {}) => ({
  title: 'Jazz in the Park', description: 'Bring a blanket.', venueName: 'Volunteer Park', venueAddress: '1247 15th Ave E',
  venueNeighborhood: 'Capitol Hill', startTime: inDays(5), endTime: inDays(5, '21:00'), category: 'music', price: 10, capacity: 3,
  imageUrl: '', tags: ['jazz'], ...over
});

module.exports = { start, inDays, eventForm };
