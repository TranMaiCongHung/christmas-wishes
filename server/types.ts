/** Tập con của D1 mà API dùng tới; D1Database thật thoả mãn kiểu này, test dùng adapter node:sqlite. */
export interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface Database {
  prepare(query: string): Statement;
}

export interface Env {
  readonly DB: Database;
  /** Secret bắt buộc: khoá HMAC để băm IP. */
  readonly IP_HASH_SALT?: string;
  /** Tuỳ chọn: chỉ khi được đặt thì mới xác minh Turnstile. */
  readonly TURNSTILE_SECRET?: string;
  /** Tuỳ chọn: khoá truy cập và ký cookie cho trang quản trị /admin. */
  readonly ADMIN_SECRET?: string;
}
