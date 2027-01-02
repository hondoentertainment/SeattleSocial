const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DEFAULT_PATH = path.join(__dirname, 'seattlesocial.db');

/** Opens the database, creating or upgrading its tables. Pass ':memory:' for a throwaway one. */
function openDb(file = process.env.DB_PATH || DEFAULT_PATH) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  createTables(db);
  upgrade(db);
  return db;
}

function createTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      neighborhood TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      profile_photo TEXT DEFAULT '',
      membership_tier TEXT DEFAULT 'free',
      events_attended INTEGER DEFAULT 0,
      interests TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      organizer_id TEXT NOT NULL,
      organizer_name TEXT NOT NULL,
      venue_id TEXT NOT NULL,
      venue_name TEXT NOT NULL,
      venue_address TEXT NOT NULL,
      venue_neighborhood TEXT NOT NULL,
      venue_lat REAL DEFAULT 0,
      venue_lng REAL DEFAULT 0,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL,
      capacity INTEGER DEFAULT 100,
      tickets_sold INTEGER DEFAULT 0,
      fomo_score INTEGER DEFAULT 50,
      image_url TEXT DEFAULT '',
      video_url TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      attendees INTEGER DEFAULT 0,
      is_published INTEGER DEFAULT 1,
      source TEXT NOT NULL DEFAULT 'member',
      url TEXT DEFAULT '',
      all_day INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rsvps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_id TEXT NOT NULL,
      status TEXT DEFAULT 'confirmed',
      ticket_count INTEGER DEFAULT 1,
      total_paid REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (event_id) REFERENCES events(id),
      UNIQUE(user_id, event_id)
    );

    CREATE TABLE IF NOT EXISTS waitlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_id TEXT NOT NULL,
      spots INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (event_id) REFERENCES events(id),
      UNIQUE(user_id, event_id)
    );

    CREATE TABLE IF NOT EXISTS saved_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (event_id) REFERENCES events(id),
      UNIQUE(user_id, event_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      event_id TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      tier TEXT NOT NULL,
      stripe_customer_id TEXT,
      stripe_subscription_id TEXT,
      current_period_end TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);
}

/** Brings a database from the first version up to date. Accounts and members' own events are kept. */
function upgrade(db) {
  const has = (table, column) => db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === column);
  if (!has('rsvps', 'arrived')) db.exec('ALTER TABLE rsvps ADD COLUMN arrived INTEGER NOT NULL DEFAULT 0');
  if (!has('users', 'calendar_key')) db.exec("ALTER TABLE users ADD COLUMN calendar_key TEXT");
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_calendar_key ON users (calendar_key)');
  if (has('events', 'source')) return;
  db.transaction(() => {
    db.exec(`
      ALTER TABLE events ADD COLUMN source TEXT NOT NULL DEFAULT 'member';
      ALTER TABLE events ADD COLUMN url TEXT DEFAULT '';
      ALTER TABLE events ADD COLUMN all_day INTEGER DEFAULT 0;
    `);
    // The first version shipped invented events (organizers org1, org2...) at real venues, with invented ticket sales.
    const old = "SELECT id FROM events WHERE organizer_id GLOB 'org[0-9]*'";
    db.exec(`
      DELETE FROM rsvps WHERE event_id IN (${old});
      DELETE FROM saved_events WHERE event_id IN (${old});
      UPDATE notifications SET event_id = NULL WHERE event_id IN (${old});
      DELETE FROM events WHERE organizer_id GLOB 'org[0-9]*';
      UPDATE events SET start_time = substr(start_time, 1, 16), end_time = substr(end_time, 1, 16);
    `);
  })();
}

module.exports = { openDb };
