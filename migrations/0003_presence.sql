-- Ai đang ở trên trang: mỗi trình duyệt một dòng, dòng cũ bị xoá khi có heartbeat mới.
CREATE TABLE presence (
  -- SHA-256 của clientId; không lưu giá trị gốc.
  client_hash TEXT PRIMARY KEY,
  -- HMAC-SHA256 của IP; không bao giờ lưu IP gốc.
  ip_hash TEXT NOT NULL,
  -- Mili giây kể từ epoch.
  last_seen INTEGER NOT NULL
);

CREATE INDEX idx_presence_last_seen ON presence (last_seen);
