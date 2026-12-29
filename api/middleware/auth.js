const jwt = require('jsonwebtoken');

const DEV_SECRET = 'seattlesocial-local-development-only';

/** Anyone who knows the secret can sign in as anyone, so a live site must set its own. */
function getSecret(env = process.env) {
  const secret = env.JWT_SECRET;
  if (env.NODE_ENV === 'production' && (!secret || secret.length < 32 || secret.startsWith('change-this'))) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 characters before running in production.');
  }
  return secret || DEV_SECRET;
}

function readUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const { id } = jwt.verify(header.slice(7), getSecret(), { algorithms: ['HS256'] });
    return req.app.locals.db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  req.user = readUser(req);
  if (!req.user) return res.status(401).json({ error: 'Please sign in' });
  next();
}

function optionalAuth(req, _res, next) {
  req.user = readUser(req);
  next();
}

const signToken = user => jwt.sign({ id: user.id }, getSecret(), { expiresIn: '30d' });

module.exports = { requireAuth, optionalAuth, signToken, getSecret };
