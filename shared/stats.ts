// Kết quả heartbeat, dùng chung giữa client (src/) và API (server/).

export interface SiteStats {
  /** Số người đang ở trên trang (đã giới hạn theo IP), luôn >= 1 vì tính cả người gọi. */
  readonly online: number;
  /** Số lời chúc đang hiện trong hộp thư. */
  readonly wishes: number;
  /** Tổng số lần lời chúc đã được mở. */
  readonly delivered: number;
}
