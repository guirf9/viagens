-- FairTryp (fairtryp.com) — Schema Cloudflare D1 (SQLite)
-- Executar com: npx wrangler d1 execute fairtryp-db --remote --file=cloudflare/schema.sql

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

CREATE TABLE IF NOT EXISTS favorite_trips (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  route_label TEXT NOT NULL,
  dates_label TEXT NOT NULL,
  total_price REAL NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_favorite_trips_user_created
  ON favorite_trips (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS support_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'pt',
  emailed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_support_messages_created
  ON support_messages (created_at DESC);

CREATE TABLE IF NOT EXISTS affiliate_clicks (
  id TEXT PRIMARY KEY,
  partner TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  target_host TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'pt',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_partner
  ON affiliate_clicks (partner, created_at DESC);

CREATE TABLE IF NOT EXISTS api_cache (
  cache_key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_api_cache_expires
  ON api_cache (expires_at);
