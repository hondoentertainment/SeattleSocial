/** A small in-memory limit, enough for one server. Keyed by address and, where given, email. */
module.exports = function rateLimit({ max, windowMs }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [key, h] of hits) if (h.until < now) hits.delete(key);
    const key = `${req.ip}|${String(req.body?.email || '').toLowerCase().slice(0, 254)}`;
    const hit = hits.get(key);
    if (!hit || hit.until < now) {
      hits.set(key, { count: 1, until: now + windowMs });
      return next();
    }
    if (++hit.count > max) {
      res.set('Retry-After', String(Math.ceil((hit.until - now) / 1000)));
      return res.status(429).json({ error: 'Too many attempts. Wait a few minutes and try again.' });
    }
    next();
  };
};
