CREATE TABLE wish_deliveries (
  wish_id TEXT NOT NULL REFERENCES wishes (id) ON DELETE CASCADE,
  client_hash TEXT NOT NULL,
  delivered_at INTEGER NOT NULL,
  PRIMARY KEY (wish_id, client_hash)
);

CREATE INDEX idx_wish_deliveries_client ON wish_deliveries (client_hash);
