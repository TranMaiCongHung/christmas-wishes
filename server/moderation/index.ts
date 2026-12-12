import { FOLDED_PHRASES } from './folded';
import { ILLEGAL_PHRASES } from './illegal';
import { BLOCKED_PHRASES } from './words';

export type Violation = 'link' | 'phone' | 'profanity' | 'illegal';

const TLDS =
  'com|net|org|vn|io|info|biz|xyz|top|app|dev|site|online|shop|club|store|tech|fun|live|link|me|co|ly|gl|gg|tv|cc|asia|edu|gov|us|uk|jp|kr|cn|ru|tk|ml';

const LINK_PATTERNS: readonly RegExp[] = [
  /[a-z][a-z0-9+.-]*:\/\//u,
  /(?<![\p{L}\p{N}])www\s*\./u,
  // Email.
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+/u,
  // Tên miền: nhãn ASCII đứng riêng, nên đuôi của từ có dấu ("nhé.Co") không bị bắt nhầm.
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])[a-z0-9-]{2,}\\.(?:${TLDS})(?![\\p{L}\\p{M}\\p{N}])`, 'u'),
];

/** Đưa các kiểu che dấu chấm ("(dot)", "[.]", "chấm com") về ".". */
function deobfuscate(text: string): string {
  return text
    .replace(/\s*[([{]\s*(?:dot|chấm|\.)\s*[)\]}]\s*/gu, '.')
    .replace(/\s+(?:dot|chấm)\s+(?=(?:com|net|org|vn)(?![\p{L}\p{N}]))/gu, '.');
}

const SEPARATOR = '[\\s.\\-_()*·•]{0,3}';

const PHONE_PATTERNS: readonly RegExp[] = [
  // 9 chữ số liền trở lên.
  /\d{9,}/u,
  // Số Việt Nam viết cách/chấm: 0 hoặc 84, chữ số tiếp theo khác 0, thêm 7-9 chữ số.
  new RegExp(`(?<!\\d)(?:\\+?84|0)${SEPARATOR}[1-9](?:${SEPARATOR}\\d){7,9}`, 'u'),
  // Số quốc tế bắt đầu bằng "+".
  new RegExp(`\\+${SEPARATOR}\\d(?:${SEPARATOR}\\d){7,}`, 'u'),
];

/** Tách thành từ; các chữ cái rời liên tiếp ("đ.m", "v c l") được ghép lại thành một từ. */
function tokenize(text: string): string[] {
  const tokens: string[] = [];
  let letters = '';
  for (const token of text.split(/[^\p{L}\p{M}\p{N}]+/u)) {
    if (/^\p{L}$/u.test(token)) {
      letters += token;
      continue;
    }
    if (letters) tokens.push(letters);
    letters = '';
    if (token) tokens.push(token);
  }
  if (letters) tokens.push(letters);
  return tokens;
}

/** Khớp nguyên từ; ghép cả bản từ thô lẫn bản đã gộp chữ cái rời để không bỏ sót kiểu nào. */
function matchesAny(text: string, phrases: readonly string[]): boolean {
  const raw = text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  return [raw, tokenize(text)].some((tokens) => {
    const haystack = ` ${tokens.join(' ')} `;
    return phrases.some((phrase) => haystack.includes(` ${phrase} `));
  });
}

const LEET: Readonly<Record<string, string>> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};

/** Đổi chữ số/ký hiệu thành chữ ("sh1t" -> "shit"); ký hiệu chỉ đổi khi đứng trước chữ/số để "vui!" không dính vào từ. */
function leetspeak(text: string): string {
  return text
    .replace(/(?<=\p{L})\*(?=\p{L})/gu, '')
    .replace(/[@$!](?=[\p{L}\p{N}])/gu, (char) => LEET[char] ?? char)
    .replace(/[013457]/gu, (char) => LEET[char] ?? char);
}

/** Gộp chuỗi chữ cái lặp lại ("fuuuck" -> "fuck"); chỉ dùng cho bản biến thể. */
const collapseRepeats = (text: string): string => text.replace(/(\p{L})\1+/gu, '$1');

/** Bỏ dấu và đổi đ -> d. */
const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/đ/gu, 'd');

/** Kiểm tra một danh sách cụm trên bản gốc và các biến thể né lọc; các biến thể chỉ thêm vào, không thay bản gốc. */
function hasPhrase(text: string, phrases: readonly string[], folded: readonly string[]): boolean {
  const leet = leetspeak(text);
  const variants = [text, leet, collapseRepeats(text), collapseRepeats(leet)];
  return variants.some(
    (variant) => matchesAny(variant, phrases) || matchesAny(fold(variant), folded),
  );
}

/** Trả về vi phạm đầu tiên của một đoạn văn bản đã sanitize, hoặc null nếu ổn. */
export function findViolation(text: string): Violation | null {
  // NFKC gộp ký tự "biến thể" (chữ/số toàn chiều rộng, chữ toán học...) trước khi so khớp.
  const normalized = text.normalize('NFKC').toLowerCase();
  const dotted = deobfuscate(normalized);
  if (LINK_PATTERNS.some((pattern) => pattern.test(dotted))) return 'link';
  if (PHONE_PATTERNS.some((pattern) => pattern.test(normalized))) return 'phone';
  if (hasPhrase(normalized, BLOCKED_PHRASES, FOLDED_PHRASES.profanity)) return 'profanity';
  return hasPhrase(normalized, ILLEGAL_PHRASES, FOLDED_PHRASES.illegal) ? 'illegal' : null;
}
