export const SERVER_CONFIG = {
  /** Tối đa số lời chúc một IP được gửi trong mỗi cửa sổ thời gian. */
  rateLimitMax: 5,
  rateLimitWindowMs: 60 * 60 * 1000,
  /** Số IP khác nhau báo cáo thì lời chúc bị ẩn. */
  reportHideThreshold: 3,
  /** Trình duyệt không gửi heartbeat trong khoảng này thì coi như đã rời trang. */
  onlineWindowMs: 75_000,
  /** Mỗi IP tính tối đa bấy nhiêu người online (chống bơm số bằng nhiều clientId). */
  presenceMaxPerIp: 5,
  /** Đủ cho nội dung + biệt danh (kể cả escape \uXXXX) và token Turnstile (tối đa 2048 ký tự). */
  maxBodyBytes: 8 * 1024,
  maxTurnstileTokenLength: 2048,
  turnstileVerifyUrl: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
} as const;

export const ERROR_MESSAGES = {
  server: 'Máy chủ đang bận, bạn thử lại sau nhé.',
  contentType: 'Dữ liệu gửi lên phải là JSON.',
  tooLarge: 'Dữ liệu gửi lên quá lớn.',
  badJson: 'Dữ liệu gửi lên không hợp lệ.',
  badClient: 'Thiếu mã trình duyệt, bạn tải lại trang nhé.',
  contentRequired: 'Bạn hãy viết lời chúc trước khi gửi.',
  contentTooLong: 'Lời chúc tối đa 200 ký tự.',
  authorTooLong: 'Biệt danh tối đa 30 ký tự.',
  link: 'Lời chúc không được chứa liên kết, tên miền hoặc email.',
  phone: 'Lời chúc không được chứa số điện thoại.',
  profanity: 'Lời chúc có từ ngữ chưa phù hợp, bạn viết nhẹ nhàng hơn nhé.',
  illegal: 'Lời chúc có nội dung vi phạm pháp luật hoặc quảng cáo, bạn viết lại nhé.',
  rateLimit: 'Bạn đã gửi nhiều lời chúc rồi, hãy thử lại sau khoảng một giờ nhé.',
  turnstile: 'Chưa xác minh được bạn không phải robot, bạn thử lại nhé.',
  notFound: 'Không tìm thấy lời chúc này.',
} as const;
