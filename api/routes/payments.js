/**
 * Optional paid membership through Stripe. Closed unless MEMBERSHIP_ON_SALE=true, because no extra
 * features are built for members yet: decide what they get before switching it on.
 */
const express = require('express');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const PLANS = {
  premium: { price: 1499, name: 'Premium' },
  'premium-plus': { price: 2999, name: 'Premium Plus' }
};

const onSale = (env = process.env) =>
  env.MEMBERSHIP_ON_SALE === 'true' && Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.CLIENT_URL);

const getStripe = () => require('stripe')(process.env.STRIPE_SECRET_KEY);

router.get('/plans', (_req, res) => {
  res.json({ plans: onSale() ? Object.entries(PLANS).map(([id, plan]) => ({ id, ...plan })) : [] });
});

router.post('/create-checkout', requireAuth, async (req, res, next) => {
  if (!onSale()) return res.status(503).json({ error: 'Membership is not on sale' });
  const { tier } = req.body;
  if (!Object.hasOwn(PLANS, tier)) return res.status(400).json({ error: 'Unknown membership' });
  if (req.user.membership_tier !== 'free') return res.status(409).json({ error: 'You already have a membership' });
  try {
    const metadata = { userId: String(req.user.id), tier };
    const session = await getStripe().checkout.sessions.create({
      mode: 'subscription',
      customer_email: req.user.email,
      metadata,
      subscription_data: { metadata },
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'usd', unit_amount: PLANS[tier].price, recurring: { interval: 'month' },
          product_data: { name: `SeattleSocial ${PLANS[tier].name}` }
        }
      }],
      success_url: `${process.env.CLIENT_URL}/profile?upgraded=true`,
      cancel_url: `${process.env.CLIENT_URL}/profile`
    });
    res.json({ checkoutUrl: session.url });
  } catch (err) { next(err); }
});

router.post('/webhook', (req, res) => {
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } = process.env;
  if (!STRIPE_SECRET_KEY || !STRIPE_WEBHOOK_SECRET) return res.status(503).json({ error: 'Stripe is not set up' });

  let event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, req.headers['stripe-signature'], STRIPE_WEBHOOK_SECRET);
  } catch {
    return res.status(400).json({ error: 'Invalid signature' });
  }

  const { db } = req.app.locals;
  const object = event.data.object;
  const { userId, tier } = object.metadata || {};
  if (event.type === 'checkout.session.completed' && Object.hasOwn(PLANS, tier || '')) {
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(Number(userId));
    if (user) {
      db.transaction(() => {
        db.prepare(`
          INSERT INTO memberships (user_id, tier, stripe_customer_id, stripe_subscription_id) VALUES (?, ?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET tier = excluded.tier, stripe_customer_id = excluded.stripe_customer_id,
            stripe_subscription_id = excluded.stripe_subscription_id
        `).run(user.id, tier, object.customer, object.subscription);
        db.prepare('UPDATE users SET membership_tier = ? WHERE id = ?').run(tier, user.id);
      })();
    }
  } else if (event.type === 'customer.subscription.deleted') {
    const member = db.prepare('SELECT user_id FROM memberships WHERE stripe_subscription_id = ?').get(object.id);
    if (member) {
      db.prepare('DELETE FROM memberships WHERE user_id = ?').run(member.user_id);
      db.prepare("UPDATE users SET membership_tier = 'free' WHERE id = ?").run(member.user_id);
    }
  }
  res.json({ received: true });
});

module.exports = router;
