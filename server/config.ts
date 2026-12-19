export const SERVER_CONFIG = {
  /** Tối đa số lời chúc một IP được gửi trong mỗi cửa sổ thời gian. */
  rateLimitMax: 5,
  rateLimitWindowMs: 60 * 60 * 1000,
  /** Tối đa số lần bốc lời chúc một IP được gọi trong mỗi cửa sổ thời gian (đủ cho chung IP, chặn cào dữ liệu). */
  randomLimitMax: 10,
  randomLimitWindowMs: 60 * 60 * 1000,
  /** Xác suất ưu tiên bốc trúng thư thật (do người dùng gửi) so với thư mẫu khi cả hai đều còn thư chưa xem. */
  realWishWeight: 0.8,
  /** Tối đa số lời hồi âm một IP được gửi trong mỗi cửa sổ thời gian. */
  replyLimitMax: 10,
  replyLimitWindowMs: 60 * 60 * 1000,
  /** Số IP khác nhau báo cáo thì lời chúc bị ẩn. */
  reportHideThreshold: 3,
  /** Trình duyệt không gửi heartbeat trong khoảng này thì coi như đã rời trang. */
  onlineWindowMs: 135_000,
  /** Mỗi IP tính tối đa bấy nhiêu người online (chống bơm số bằng nhiều clientId). */
  presenceMaxPerIp: 5,
  /** Đủ cho nội dung + biệt danh (kể cả escape \uXXXX) và token Turnstile (tối đa 2048 ký tự). */
  maxBodyBytes: 8 * 1024,
  maxTurnstileTokenLength: 2048,
  turnstileVerifyUrl: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  /** Khoảng nghỉ tối thiểu để tính là một lượt truy cập mới của cùng một trình duyệt. */
  visitorSessionGapMs: 30 * 60 * 1000,
  /** Thời hạn phiên đăng nhập quản trị (24 giờ). */
  adminSessionTtlMs: 24 * 60 * 60 * 1000,
  /** Tối đa số lần đăng nhập sai từ một IP trong cửa sổ thời gian. */
  adminLoginMaxAttempts: 5,
  adminLoginWindowMs: 15 * 60 * 1000,
  /** Số lượng lời chúc tối đa trả về mỗi lần tải lịch sử ở trang quản trị. */
  adminMaxWishes: 200,
  /** Kích thước trang mặc định và tối đa cho phân trang lời chúc ở trang quản trị. */
  adminWishesPageSize: 20,
  adminWishesMaxPageSize: 50,
  /** Số lượng hồi âm tối đa trả về mỗi lần tải lịch sử ở trang quản trị. */
  adminMaxReplies: 200,
  /** Kích thước trang mặc định và tối đa cho phân trang hồi âm ở trang quản trị. */
  adminRepliesPageSize: 20,
  adminRepliesMaxPageSize: 50,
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
  randomRateLimit: 'Bạn đã mở nhiều lá thư rồi, hãy thử lại sau khoảng một giờ nhé.',
  replyRequired: 'Bạn hãy viết lời hồi âm trước khi gửi.',
  replyTooLong: 'Lời hồi âm tối đa 200 ký tự.',
  replyAlreadySent: 'Bạn đã gửi lời hồi âm cho lá thư này rồi.',
  replyOwnWish: 'Bạn không thể tự hồi âm lời chúc của chính mình.',
  replyRateLimit: 'Bạn đã gửi nhiều hồi âm rồi, hãy thử lại sau khoảng một giờ nhé.',
  turnstile: 'Chưa xác minh được bạn không phải robot, bạn thử lại nhé.',
  notFound: 'Không tìm thấy lời chúc này.',
  replyNotFound: 'Không tìm thấy hồi âm này.',
  adminDisabled: 'Trang quản trị chưa được bật (thiếu ADMIN_SECRET).',
  adminUnauthorized: 'Mã quản trị không đúng hoặc phiên đăng nhập đã hết hạn.',
  adminRateLimit: 'Bạn đã thử sai quá nhiều lần, vui lòng đợi 15 phút.',
  badStatus: 'Trạng thái lời chúc không hợp lệ.',
} as const;
