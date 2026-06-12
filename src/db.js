const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, '..', 'data.sqlite'));

db.prepare(`CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  hash TEXT UNIQUE,
  issuer TEXT,
  timestamp INTEGER,
  tx_hash TEXT,
  created_at INTEGER DEFAULT (strftime('%s','now'))
)`).run();

db.prepare(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  password_hash TEXT,
  role TEXT DEFAULT 'user',
  email_verified INTEGER DEFAULT 0,
  verification_token TEXT,
  verification_sent_at INTEGER,
  created_at INTEGER DEFAULT (strftime('%s','now'))
)`).run();

db.prepare(`CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  token TEXT,
  expires_at INTEGER,
  used INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (strftime('%s','now'))
)`).run();

// Ensure legacy DBs get the new columns (ALTER TABLE if missing)
try {
  const info = db.prepare("PRAGMA table_info('users')").all();
  const cols = info.map(r => r.name);
  if (!cols.includes('email_verified')) db.prepare('ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0').run();
  if (!cols.includes('verification_token')) db.prepare('ALTER TABLE users ADD COLUMN verification_token TEXT').run();
  if (!cols.includes('verification_sent_at')) db.prepare('ALTER TABLE users ADD COLUMN verification_sent_at INTEGER').run();
} catch (e) {
  // ignore
}
module.exports = db;
