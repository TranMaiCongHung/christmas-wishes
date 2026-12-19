-- Ghi nhận lượt bốc lời chúc theo IP đã băm để chống script cào hết hộp thư hoặc bơm số đã mở.
CREATE TABLE random_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_random_requests_ip_time ON random_requests (ip_hash, created_at);
