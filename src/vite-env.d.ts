interface ImportMetaEnv {
  /** Đặt khi muốn bật Turnstile; bỏ trống thì không tải script Cloudflare. */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
}
