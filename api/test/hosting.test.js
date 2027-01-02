const test = require('node:test');
const assert = require('node:assert/strict');
const { start, inDays, eventForm } = require('./helpers');
const { seattleToUtc } = require('../lib/dates');

async function party(t, over) {
  const site = await start(t);
  const host = await site.signUp('Host');
  const { data: { event } } = await site.call('POST', '/api/organizer/events', { token: host, body: eventForm(over) });
  const join = (token, spots) => site.call('POST', '/api/rsvps', { token, body: { eventId: event.id, spots } });
  const wait = (token, spots) => site.call('PUT', `/api/rsvps/waitlist/${event.id}`, { token, body: { spots } });
  const mine = async token => (await site.call('GET', '/api/rsvps', { token })).data;
  return { ...site, host, event, join, wait, mine };
}

test('a spot that opens goes to the first person waiting who fits, and they are told', async t => {
  const { call, signUp, event, join, wait, mine } = await party(t, { capacity: 3 });
  const [ana, ben, cat, dee] = [await signUp('Ana'), await signUp('Ben'), await signUp('Cat'), await signUp('Dee')];
  assert.equal((await wait(ben, 1)).status, 409, 'no line while there is room');
  await join(ana, 2);
  await join(dee, 1);
  assert.equal((await wait(ana, 1)).status, 409, 'already going');
  assert.equal((await wait(ben, 4)).status, 409, 'more than the event holds');
  await wait(ben, 2);
  const { data } = await wait(cat, 1);
  assert.deepEqual(data.waits.map(w => [w.eventId, w.spots, w.place]), [[event.id, 1, 2]]);
  assert.equal((await wait(ben, 3)).data.waits[0].place, 1, 'changing spots keeps your place');
  await wait(ben, 2);

  await call('DELETE', `/api/rsvps/${event.id}`, { token: dee });
  assert.equal((await mine(cat)).rsvps.length, 1, 'one spot opened, so Cat fits and Ben waits');
  assert.equal((await mine(ben)).waits[0].place, 1);
  const notes = (await call('GET', '/api/users/notifications', { token: cat })).data.notifications;
  assert.ok(notes.some(n => n.type === 'waitlist_in'));

  await call('DELETE', `/api/rsvps/${event.id}`, { token: ana });
  assert.equal((await mine(ben)).rsvps[0].spots, 2);
  assert.equal((await call('GET', `/api/events/${event.id}`)).data.event.going, 3);
});

test('raising the capacity lets people in, and leaving the line works', async t => {
  const { call, signUp, host, event, join, wait, mine } = await party(t, { capacity: 1 });
  const [ana, ben, cat] = [await signUp('Ana'), await signUp('Ben'), await signUp('Cat')];
  await join(ana, 1);
  await wait(ben, 1);
  await wait(cat, 1);
  await call('DELETE', `/api/rsvps/waitlist/${event.id}`, { token: ben });
  await call('PUT', `/api/organizer/events/${event.id}`, { token: host, body: eventForm({ capacity: 5 }) });
  assert.equal((await mine(cat)).rsvps.length, 1);
  assert.deepEqual(await mine(ben), { rsvps: [], waits: [] });
});

test('people waiting are told when an event is called off', async t => {
  const { call, signUp, host, event, join, wait } = await party(t, { capacity: 1 });
  const [ana, ben] = [await signUp('Ana'), await signUp('Ben')];
  await join(ana, 1);
  await wait(ben, 1);
  assert.equal((await call('DELETE', `/api/organizer/events/${event.id}`, { token: host })).status, 200);
  const notes = (await call('GET', '/api/users/notifications', { token: ben })).data.notifications;
  assert.deepEqual(notes.map(n => n.type), ['event_cancelled']);
});

test('the door list shows names without emails, and only to the host', async t => {
  const { call, signUp, host, event, join, wait } = await party(t, { capacity: 3 });
  const [ana, ben] = [await signUp('Ana'), await signUp('Ben')];
  await join(ana, 3);
  await wait(ben, 1);
  const path = `/api/organizer/events/${event.id}/guests`;
  assert.equal((await call('GET', path, { token: ana })).status, 404);
  const { data } = await call('GET', path, { token: host });
  assert.deepEqual(data.guests, [{ id: 1, name: 'Ana', spots: 3, arrived: 0 }]);
  assert.deepEqual(data.waiting, [{ name: 'Ben', spots: 1 }]);
  assert.equal(JSON.stringify(data).includes('@'), false);

  const arrive = (arrived, token = host) => call('PUT', `${path}/1`, { token, body: { arrived } });
  assert.equal((await arrive(2)).data.guests[0].arrived, 2);
  assert.equal((await arrive(4)).status, 400);
  assert.equal((await arrive(1, ana)).status, 404);
  assert.equal((await call('DELETE', `/api/rsvps/${event.id}`, { token: ana })).status, 409, 'checked in');
});

test('the calendar link follows sign-ups, needs no sign-in, and can be replaced', async t => {
  const { call, signUp, event, join } = await party(t, { title: 'Jazz, in the Park', capacity: 0 });
  const ana = await signUp('Ana');
  const { path } = (await call('GET', '/api/users/calendar', { token: ana })).data;
  assert.equal((await call('GET', '/api/users/calendar', { token: ana })).data.path, path);
  assert.equal((await call('GET', path)).data.includes('VEVENT'), false);
  await join(ana, 1);
  const feed = await call('GET', path);
  assert.match(feed.headers.get('content-type'), /^text\/calendar/);
  assert.match(feed.data, /SUMMARY:Jazz\\, in the Park\r\n/);
  const starts = seattleToUtc(inDays(5)).toISOString().replace(/[-:]|\.\d+/g, '');
  assert.ok(feed.data.includes(`DTSTART:${starts}`));
  await call('DELETE', `/api/rsvps/${event.id}`, { token: ana });
  assert.equal((await call('GET', path)).data.includes('VEVENT'), false);

  const next = (await call('POST', '/api/users/calendar/reset', { token: ana })).data.path;
  assert.equal((await call('GET', path)).status, 404);
  assert.equal((await call('GET', next)).status, 200);
  assert.equal((await call('GET', '/api/calendar/null.ics')).status, 404);
});

test('Seattle clock times convert in both summer and winter', () => {
  assert.equal(seattleToUtc('2027-01-15T19:00').toISOString(), '2027-01-16T03:00:00.000Z');
  assert.equal(seattleToUtc('2027-07-15T19:00').toISOString(), '2027-07-16T02:00:00.000Z');
  assert.equal(seattleToUtc('2027-03-14T02:30').toISOString(), '2027-03-14T10:30:00.000Z');
});
