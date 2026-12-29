const { seattleNow } = require('./dates');

/** What an account's own owner may see. Never includes the password hash. */
function publicUser(db, user) {
  const attended = db.prepare(
    'SELECT COUNT(*) AS n FROM rsvps r JOIN events e ON e.id = r.event_id WHERE r.user_id = ? AND e.end_time < ?'
  ).get(user.id, seattleNow()).n;
  return {
    id: user.id, name: user.name, email: user.email, neighborhood: user.neighborhood, bio: user.bio,
    membership_tier: user.membership_tier, interests: JSON.parse(user.interests || '[]'), events_attended: attended
  };
}

module.exports = { publicUser };
