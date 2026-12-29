const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const { openDb } = require('../db');
const { fromRow } = require('../lib/cityEvents');
const { getSampleEvents } = require('../lib/sampleEvents');
const { refreshSamples, createCitySync } = require('../lib/eventStore');
const { seattleNow, parseLocal } = require('../lib/dates');
const { createApp } = require('../app');
const { start } = require('./helpers');

const NOW = new Date('2027-03-10T20:00:00Z'); // noon in Seattle, before the clocks change
const permit = (over = {}) => ({
  name_of_event: 'Hot Chocolate Run', permit_status: 'Complete', event_start_date: '2027-03-20T07:00:00.000',
  event_end_date: '2027-03-20T12:00:00.000', event_location_park: 'Seattle Center', event_location_neighborhood: 'Queen Anne',
  event_category: 'Athletic', attendance: '9000', organization: 'Run Co', ...over
});
const answer = rows => async () => ({ ok: true, json: async () => rows });
const ids = db => db.prepare('SELECT id FROM events ORDER BY id').all().map(r => r.id);

test('Seattle time, whatever the server clock says', () => {
  assert.equal(seattleNow(new Date('2027-01-01T07:30:00Z')), '2026-12-31T23:30');
  assert.equal(seattleNow(new Date('2027-07-01T07:00:00Z')), '2027-07-01T00:00');
  assert.equal(parseLocal('2027-03-20T07:00:00.000'), '2027-03-20T07:00');
  assert.equal(parseLocal('2027-13-01T07:00'), null);
});

test('a city permit becomes an event without invented details', () => {
  const event = fromRow(permit());
  assert.deepEqual(
    [event.id, event.category, event.neighborhood, event.price, event.capacity, event.endTime],
    ['city-hot-chocolate-run-2027-03-20', 'sports-fitness', 'Queen Anne', null, 0, '2027-03-20T12:00']
  );
  assert.match(event.description, /about 9,000 people/);
  const wholeDays = fromRow(permit({ event_start_date: '2027-03-20T00:00:00.000', event_end_date: '2027-03-21T00:00:00.000' }));
  assert.deepEqual([wholeDays.allDay, wholeDays.endTime], [true, '2027-03-22T00:00']);
  assert.equal(fromRow(permit({ permit_status: 'Cancelled' })), null);
  assert.equal(fromRow(permit({ event_start_date: undefined })), null);
});

test('city events are stored, refreshed on schedule, and dropped only when the city drops them', async () => {
  const db = openDb(':memory:');
  let reply = answer([permit(), permit({ name_of_event: 'Spring Market' })]);
  let calls = 0;
  const sync = createCitySync(db, { fetchImpl: (...args) => { calls++; return reply(...args); }, log: { warn() {} } });
  const after = hours => new Date(NOW.getTime() + hours * 3600000);

  await sync(NOW);
  await sync(after(1));
  assert.equal(calls, 1);
  assert.equal(ids(db).length, 2);
  db.prepare("INSERT INTO users (email, password_hash, name) VALUES ('a@example.com', 'x', 'A')").run();
  db.prepare("INSERT INTO rsvps (user_id, event_id) VALUES (1, 'city-spring-market-2027-03-20')").run();
  db.prepare("UPDATE events SET tickets_sold = 1 WHERE id = 'city-spring-market-2027-03-20'").run();

  reply = async () => { throw new Error('offline'); };
  await sync(after(7));
  reply = answer([]);
  await sync(after(8));
  assert.equal(ids(db).length, 2, 'a failure or an empty answer removes nothing');

  reply = answer([permit({ name_of_event: 'Spring Market' })]);
  await sync(after(15));
  assert.deepEqual(ids(db), ['city-spring-market-2027-03-20']);
  assert.equal(db.prepare('SELECT tickets_sold FROM events').get().tickets_sold, 1, 'a refresh keeps the count');

  reply = answer([permit()]);
  await sync(after(22));
  assert.match(db.prepare('SELECT message FROM notifications').get().message, /no longer lists it/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM rsvps').get().n, 0);
});

test('samples are always in the future, carry no invented crowd, and can be switched off', () => {
  for (let day = 0; day < 7; day++) {
    const now = new Date(NOW.getTime() + day * 86400000);
    for (const e of getSampleEvents(now)) assert.ok(e.startTime > seattleNow(now) && e.endTime > e.startTime, e.id);
  }
  const db = openDb(':memory:');
  refreshSamples(db, true, NOW);
  const before = db.prepare("SELECT start_time FROM events WHERE id = 'sample-synth'").get().start_time;
  assert.equal(db.prepare('SELECT SUM(tickets_sold) AS n FROM events').get().n, 0);
  refreshSamples(db, true, new Date(NOW.getTime() + 21 * 86400000));
  assert.ok(db.prepare("SELECT start_time FROM events WHERE id = 'sample-synth'").get().start_time > before);
  refreshSamples(db, false, NOW);
  assert.deepEqual(ids(db), []);
});

test('a database from the first version loses its invented events and keeps its members', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const file = path.join(dir, 'old.db');
  openDb(file).close();
  const old = new Database(file);
  old.exec('ALTER TABLE events DROP COLUMN source; ALTER TABLE events DROP COLUMN url; ALTER TABLE events DROP COLUMN all_day;');
  old.prepare("INSERT INTO users (email, password_hash, name) VALUES ('a@example.com', 'x', 'A')").run();
  const add = old.prepare(`INSERT INTO events (id, title, description, organizer_id, organizer_name, venue_id, venue_name, venue_address,
    venue_neighborhood, start_time, end_time, category) VALUES (?, 'T', 'D', ?, 'O', 'v', 'V', '', 'N', '2027-05-17T20:00:00', '2027-05-18T01:00:00', 'music')`);
  add.run('1', 'org1');
  add.run('evt_mine', '1');
  old.prepare("INSERT INTO rsvps (user_id, event_id) VALUES (1, '1')").run();
  old.close();

  const db = openDb(file);
  assert.deepEqual(db.prepare('SELECT id, source, start_time FROM events').all(), [{ id: 'evt_mine', source: 'member', start_time: '2027-05-17T20:00' }]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
  db.close();
});

test('a live site will not start on a guessable sign-in secret', () => {
  const env = { NODE_ENV: 'production', CITY_EVENTS: 'false' };
  assert.throws(() => createApp({ db: openDb(':memory:'), env }), /JWT_SECRET/);
  assert.throws(() => createApp({ db: openDb(':memory:'), env: { ...env, JWT_SECRET: 'short' } }), /JWT_SECRET/);
  const app = createApp({ db: openDb(':memory:'), env: { ...env, JWT_SECRET: 'x'.repeat(40) } });
  assert.equal(app.locals.samples, false);
});

test('the server also serves the site, without hiding missing files', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, 'index.html'), '<title>SeattleSocial</title>');
  const { call } = await start(t, { app: { siteDir: dir } });
  assert.match((await call('GET', '/events/anything')).data, /SeattleSocial/);
  assert.equal((await call('GET', '/assets/gone.js')).status, 404);
});
