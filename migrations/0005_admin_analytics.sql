-- Lưu lịch sử người truy cập (chỉ lưu hash, không lưu IP gốc hay clientId gốc).
CREATE TABLE visitors (
  client_hash TEXT PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX idx_visitors_last_seen ON visitors (last_seen);
CREATE INDEX idx_visitors_first_seen ON visitors (first_seen);

-- Giới hạn số lần đăng nhập admin sai theo IP đã băm.
CREATE TABLE admin_login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_admin_login_ip_time ON admin_login_attempts (ip_hash, created_at);
