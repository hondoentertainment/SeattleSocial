const test = require('node:test');
const assert = require('node:assert/strict');
const { start, inDays, eventForm } = require('./helpers');

test('accounts: sign up, sign in, and refuse bad details', async t => {
  const { call } = await start(t);
  const body = { name: ' Ana ', email: 'Ana@Example.com', password: 'long enough' };
  const made = await call('POST', '/api/auth/register', { body });
  assert.equal(made.status, 201);
  assert.deepEqual(made.data.user, {
    id: 1, name: 'Ana', email: 'ana@example.com', neighborhood: '', bio: '', membership_tier: 'free', interests: [], events_attended: 0
  });
  assert.equal((await call('POST', '/api/auth/register', { body })).status, 409);
  assert.equal((await call('POST', '/api/auth/register', { body: { ...body, email: 'b@example.com', password: 'short' } })).status, 400);
  assert.equal((await call('POST', '/api/auth/register', { body: { ...body, email: { $ne: 1 } } })).status, 400);

  const signedIn = await call('POST', '/api/auth/login', { body: { email: 'ana@example.com', password: 'long enough' } });
  assert.deepEqual(signedIn.data.user.interests, []);
  assert.equal(JSON.stringify(signedIn.data).includes('password'), false);
  assert.equal((await call('GET', '/api/auth/me', { token: signedIn.data.token })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', { token: 'nonsense' })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { body: { email: 'ana@example.com', password: 'wrong one' } })).status, 401);
});

test('repeated sign-in attempts are slowed down', async t => {
  const { call } = await start(t);
  const body = { email: 'nobody@example.com', password: 'guess guess' };
  const statuses = [];
  for (let i = 0; i < 11; i++) statuses.push((await call('POST', '/api/auth/login', { body })).status);
  assert.deepEqual(statuses, [...Array(10).fill(401), 429]);
});

test('a published event shows up for everyone, with a true count of who is going', async t => {
  const { call, signUp } = await start(t);
  const host = await signUp('Host');
  const { data: { event } } = await call('POST', '/api/organizer/events', { token: host, body: eventForm() });
  assert.equal(event.going, 0);
  assert.equal(event.organizerName, 'Host');

  const guest = await signUp('Guest');
  const { data: { rsvp } } = await call('POST', '/api/rsvps', { token: guest, body: { eventId: event.id, spots: 2 } });
  assert.equal(rsvp.dueAtDoor, 20);
  assert.equal((await call('GET', '/api/events')).data.events[0].going, 2);

  const third = await signUp('Third');
  const full = await call('POST', '/api/rsvps', { token: third, body: { eventId: event.id, spots: 2 } });
  assert.deepEqual([full.status, full.data.error], [409, 'Only 1 spot left']);
  assert.equal((await call('POST', '/api/rsvps', { token: guest, body: { eventId: event.id } })).status, 409);

  const dashboard = (await call('GET', '/api/organizer/events', { token: host })).data;
  assert.deepEqual(dashboard.stats, { totalEvents: 1, upcomingEvents: 1, totalGoing: 2, expectedAtDoor: 20 });

  assert.equal((await call('DELETE', `/api/rsvps/${event.id}`, { token: guest })).status, 200);
  assert.equal((await call('GET', `/api/events/${event.id}`)).data.event.going, 0);
  assert.equal((await call('DELETE', `/api/rsvps/${event.id}`, { token: guest })).status, 404);
});

test('spot counts that would corrupt the total are refused', async t => {
  const { call, signUp } = await start(t);
  const token = await signUp();
  const { data: { event } } = await call('POST', '/api/organizer/events', { token, body: eventForm() });
  for (const spots of [0, -5, 1.5, '2', 11, null]) {
    assert.equal((await call('POST', '/api/rsvps', { token, body: { eventId: event.id, spots } })).status, 400, String(spots));
  }
  assert.equal((await call('GET', `/api/events/${event.id}`)).data.event.going, 0);
});

test('organizers: checks on the form, edits keep the other details, and only the owner can change an event', async t => {
  const { call, signUp } = await start(t);
  const host = await signUp('Host');
  const make = over => call('POST', '/api/organizer/events', { token: host, body: eventForm(over) });
  for (const bad of [
    { title: ' ' }, { startTime: 'soon' }, { startTime: '2027-02-30T10:00' }, { endTime: inDays(4) }, { category: 'other' }, { price: -1 },
    { capacity: 2.5 }, { imageUrl: 'javascript:alert(1)' }, { startTime: inDays(-3), endTime: inDays(-2) }
  ]) assert.equal((await make(bad)).status, 400, JSON.stringify(bad));

  const { data: { event } } = await make();
  const path = `/api/organizer/events/${event.id}`;
  const other = await signUp('Other');
  assert.equal((await call('PUT', path, { token: other, body: eventForm() })).status, 404);
  assert.equal((await call('DELETE', path, { token: other })).status, 404);

  await call('POST', '/api/rsvps', { token: other, body: { eventId: event.id, spots: 2 } });
  assert.equal((await call('PUT', path, { token: host, body: eventForm({ capacity: 1 }) })).status, 409);
  const edited = await call('PUT', path, { token: host, body: eventForm({ venueName: 'Cal Anderson Park' }) });
  assert.equal(edited.data.event.venue.name, 'Cal Anderson Park');
  assert.equal(edited.data.event.going, 2);
  const [latest] = (await call('GET', '/api/users/notifications', { token: other })).data.notifications;
  assert.equal(latest.type, 'event_changed');
});

test('a hidden event is only visible to its organizer', async t => {
  const { call, signUp } = await start(t);
  const host = await signUp('Host');
  const { data: { event } } = await call('POST', '/api/organizer/events', { token: host, body: eventForm() });
  const hide = await call('PUT', `/api/organizer/events/${event.id}/published`, { token: host, body: { isPublished: false } });
  assert.equal(hide.data.event.isPublished, false);
  assert.equal((await call('GET', '/api/events')).data.events.length, 0);
  assert.equal((await call('GET', `/api/events/${event.id}`)).status, 404);
  assert.equal((await call('GET', `/api/events/${event.id}`, { token: host })).status, 200);
  assert.equal((await call('POST', '/api/rsvps', { token: host, body: { eventId: event.id } })).status, 404);
});

test('deleting an event people are going to works and tells them', async t => {
  const { call, signUp } = await start(t);
  const host = await signUp('Host');
  const guest = await signUp('Guest');
  const { data: { event } } = await call('POST', '/api/organizer/events', { token: host, body: eventForm() });
  await call('POST', '/api/rsvps', { token: guest, body: { eventId: event.id } });
  await call('PUT', `/api/users/saved/${event.id}`, { token: guest });
  assert.equal((await call('PUT', `/api/organizer/events/${event.id}/published`, { token: host, body: { isPublished: false } })).status, 409);
  assert.equal((await call('DELETE', `/api/organizer/events/${event.id}`, { token: host })).status, 200);
  assert.deepEqual((await call('GET', '/api/rsvps', { token: guest })).data.rsvps, []);
  const { notifications } = (await call('GET', '/api/users/notifications', { token: guest })).data;
  assert.equal(notifications[0].title, 'Jazz in the Park is off');
  assert.ok(notifications.every(n => n.eventId === undefined));
});

test('events that are over cannot be joined, leave the list, and count as attended', async t => {
  const { call, signUp, db } = await start(t);
  const token = await signUp();
  const make = async () => (await call('POST', '/api/organizer/events', { token, body: eventForm() })).data.event.id;
  const joined = await make();
  const missed = await make();
  await call('POST', '/api/rsvps', { token, body: { eventId: joined } });
  db.prepare('UPDATE events SET start_time = ?, end_time = ?').run(inDays(-2), inDays(-2, '21:00'));
  assert.equal((await call('GET', '/api/events')).data.events.length, 0);
  assert.equal((await call('POST', '/api/rsvps', { token, body: { eventId: missed } })).status, 409);
  assert.equal((await call('GET', '/api/auth/me', { token })).data.user.events_attended, 1);
});

test('one reminder is written for an event within a day', async t => {
  const { call, signUp, db } = await start(t);
  const token = await signUp();
  const { data: { event } } = await call('POST', '/api/organizer/events', { token, body: eventForm() });
  await call('POST', '/api/rsvps', { token, body: { eventId: event.id } });
  const { seattleNow, addMinutes } = require('../lib/dates');
  db.prepare('UPDATE events SET start_time = ?, end_time = ?').run(addMinutes(seattleNow(), 120), addMinutes(seattleNow(), 240));
  await call('GET', '/api/users/notifications', { token });
  const { notifications } = (await call('GET', '/api/users/notifications', { token })).data;
  assert.deepEqual(notifications.map(n => n.type), ['event_reminder', 'rsvp_confirmed']);
  assert.ok(Math.abs(Date.now() - Date.parse(notifications[0].createdAt)) < 60000);
  await call('POST', '/api/users/notifications/read', { token });
  assert.ok((await call('GET', '/api/users/notifications', { token })).data.notifications.every(n => n.isRead));
});

test('saving events and editing a profile', async t => {
  const { call, signUp } = await start(t);
  const token = await signUp();
  const { data: { event } } = await call('POST', '/api/organizer/events', { token, body: eventForm() });
  assert.equal((await call('PUT', `/api/users/saved/${event.id}`, { token })).status, 200);
  assert.equal((await call('PUT', `/api/users/saved/${event.id}`, { token })).status, 200);
  assert.equal((await call('PUT', '/api/users/saved/nope', { token })).status, 404);
  assert.equal((await call('GET', '/api/users/saved', { token })).data.events.length, 1);
  await call('DELETE', `/api/users/saved/${event.id}`, { token });
  assert.equal((await call('GET', '/api/users/saved', { token })).data.events.length, 0);

  const { data: { user } } = await call('PUT', '/api/users/profile', { token, body: { bio: 'Hi', interests: ['music', 'made-up'] } });
  assert.deepEqual([user.bio, user.interests, user.name], ['Hi', ['music'], 'Sam']);
  assert.equal((await call('PUT', '/api/users/profile', { token, body: { name: ' ' } })).status, 400);
});

test('private routes need an account, and bad requests get a clear answer', async t => {
  const { call } = await start(t);
  for (const path of ['/api/rsvps', '/api/users/saved', '/api/users/notifications', '/api/organizer/events']) {
    assert.equal((await call('GET', path)).status, 401, path);
  }
  assert.equal((await call('POST', '/api/auth/login', { body: '{oops' })).status, 400);
  assert.equal((await call('GET', '/api/nothing')).status, 404);
  assert.equal((await call('GET', '/api/health')).data.status, 'ok');
});
