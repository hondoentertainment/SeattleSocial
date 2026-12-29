const test = require('node:test');
const assert = require('node:assert/strict');
const stripe = require('stripe')('sk_test_x');
const { start } = require('./helpers');

function withEnv(t, values) {
  const before = { ...process.env };
  Object.assign(process.env, values);
  t.after(() => { for (const key of Object.keys(values)) { if (key in before) process.env[key] = before[key]; else delete process.env[key]; } });
}

test('membership is closed until it is switched on', async t => {
  const { call, signUp } = await start(t);
  assert.deepEqual((await call('GET', '/api/payments/plans')).data.plans, []);
  const token = await signUp();
  assert.equal((await call('POST', '/api/payments/create-checkout', { token, body: { tier: 'premium' } })).status, 503);
  assert.equal((await call('POST', '/api/payments/webhook', { body: {} })).status, 503);
});

test('a signed Stripe message sets the plan that was bought, and a cancellation ends it', async t => {
  const secret = 'whsec_test';
  withEnv(t, { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: secret });
  const { call, signUp } = await start(t);
  const token = await signUp();
  const tier = async () => (await call('GET', '/api/auth/me', { token })).data.user.membership_tier;
  const send = (type, object, key = secret) => {
    const payload = JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object } });
    return call('POST', '/api/payments/webhook', {
      body: payload, headers: { 'stripe-signature': stripe.webhooks.generateTestHeaderString({ payload, secret: key }) }
    });
  };
  const bought = { metadata: { userId: '1', tier: 'premium-plus' }, customer: 'cus_1', subscription: 'sub_1' };

  assert.equal((await send('checkout.session.completed', bought, 'whsec_wrong')).status, 400);
  assert.equal(await tier(), 'free');
  assert.equal((await send('checkout.session.completed', bought)).status, 200);
  assert.equal(await tier(), 'premium-plus');
  await send('customer.subscription.deleted', { id: 'sub_1' });
  assert.equal(await tier(), 'free');
});
