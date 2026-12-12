CREATE TABLE wishes (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  content TEXT NOT NULL,
  author TEXT,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden')),
  delivered_count INTEGER NOT NULL DEFAULT 0,
  report_count INTEGER NOT NULL DEFAULT 0,
  -- SHA-256 của clientId; NULL với lời chúc mẫu.
  client_hash TEXT,
  -- HMAC-SHA256 của IP; không bao giờ lưu IP gốc.
  ip_hash TEXT,
  -- Mili giây kể từ epoch.
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);

CREATE INDEX idx_wishes_delivery ON wishes (status, delivered_count);
CREATE INDEX idx_wishes_rate_limit ON wishes (ip_hash, created_at);

CREATE TABLE reports (
  wish_id TEXT NOT NULL REFERENCES wishes (id) ON DELETE CASCADE,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (wish_id, ip_hash)
);
