CREATE TABLE replies (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  wish_id TEXT NOT NULL REFERENCES wishes (id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  client_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  UNIQUE (wish_id, client_hash)
);

CREATE INDEX idx_replies_wish ON replies (wish_id, created_at);
CREATE INDEX idx_replies_rate_limit ON replies (ip_hash, created_at);
