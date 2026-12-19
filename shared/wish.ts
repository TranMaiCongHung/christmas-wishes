// Hợp đồng dùng chung giữa client (src/) và API (server/). Không phụ thuộc DOM hay Cloudflare.

export const WISH_LIMITS = {
  contentMax: 200,
  authorMax: 30,
  replyMax: 200,
} as const;

export const CLIENT_ID_HEADER = 'X-Client-Id';

export const CLIENT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface Wish {
  readonly id: string;
  readonly content: string;
  readonly author: string | null;
}

export interface ApiErrorBody {
  readonly error: { readonly code: string; readonly message: string };
}

export interface NewWishBody {
  readonly content: string;
  readonly author?: string;
  readonly turnstileToken?: string;
}

export interface NewReplyBody {
  readonly content: string;
}

export interface WishReply {
  readonly id: string;
  readonly content: string;
  readonly createdAt: number;
}

export interface MyWishWithReplies {
  readonly id: string;
  readonly content: string;
  readonly author: string | null;
  readonly createdAt: number;
  readonly replies: readonly WishReply[];
}

// Ký tự điều khiển, định dạng (zero-width, bidi, BOM...), surrogate lẻ và các "khoảng trống vô hình".
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Cs}]|\u034f|\u115f|\u1160|\u17b4|\u17b5|\u2800|\u3164|\uffa0/gu;

/** Chuẩn hoá văn bản người dùng nhập: NFC, gộp khoảng trắng/xuống dòng, bỏ ký tự vô hình, trim. */
export function sanitizeText(value: string): string {
  // Đổi xuống dòng/tab thành dấu cách trước; bỏ ký tự vô hình trước khi gộp khoảng trắng,
  // để U+FEFF (được \s coi là khoảng trắng) không tách được một từ làm đôi.
  return value
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]/g, ' ')
    .replace(INVISIBLE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
}

/** Độ dài tính theo code point (emoji ngoài BMP tính là 1). */
export function codePointLength(value: string): number {
  return Array.from(value).length;
}
