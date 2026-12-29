const express = require('express');
const bcrypt = require('bcryptjs');
const { signToken, requireAuth } = require('../middleware/auth');
const rateLimit = require('../middleware/rateLimit');
const { publicUser } = require('../lib/users');

const router = express.Router();
const limit = rateLimit({ max: 10, windowMs: 15 * 60 * 1000 });
// Compared against when the email is unknown, so both cases take the same time.
const NO_ACCOUNT_HASH = bcrypt.hashSync('no such account', 12);

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

router.post('/register', limit, async (req, res, next) => {
  try {
    const { db } = req.app.locals;
    const name = text(req.body.name, 80);
    const email = text(req.body.email, 254).toLowerCase();
    const { password } = req.body;
    if (!name || !email || typeof password !== 'string') {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    // bcrypt ignores everything after 72 bytes.
    if (Buffer.byteLength(password) > 72) return res.status(400).json({ error: 'Password must be at most 72 characters' });

    const hash = await bcrypt.hash(password, 12);
    const result = db.prepare(
      'INSERT OR IGNORE INTO users (name, email, password_hash, neighborhood) VALUES (?, ?, ?, ?)'
    ).run(name, email, hash, text(req.body.neighborhood, 60));
    if (result.changes === 0) return res.status(409).json({ error: 'An account with this email already exists' });

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    res.status(201).json({ token: signToken(user), user: publicUser(db, user) });
  } catch (err) { next(err); }
});

router.post('/login', limit, async (req, res, next) => {
  try {
    const { db } = req.app.locals;
    const { password } = req.body;
    if (typeof req.body.email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(req.body.email.trim().toLowerCase());
    const valid = await bcrypt.compare(password, user ? user.password_hash : NO_ACCOUNT_HASH);
    if (!user || !valid) return res.status(401).json({ error: 'Invalid email or password' });
    res.json({ token: signToken(user), user: publicUser(db, user) });
  } catch (err) { next(err); }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.app.locals.db, req.user) });
});

module.exports = router;
