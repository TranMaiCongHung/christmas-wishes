import { CLIENT_ID_HEADER, CLIENT_ID_PATTERN } from '../shared/wish';
import { ERROR_MESSAGES } from './config';
import { HttpError } from './http';
import type { Env } from './types';

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Thiếu secret thì đóng hẳn (500) thay vì lưu IP theo cách yếu hơn. */
export function requireSalt(env: Env): string {
  if (!env.IP_HASH_SALT) throw new HttpError(500, 'server', ERROR_MESSAGES.server);
  return env.IP_HASH_SALT;
}

/**
 * IPv6: một thuê bao thường có cả dải /64, nên gộp theo /64 để đổi địa chỉ không vượt được
 * giới hạn gửi hay tự mình báo cáo đủ số lần. IPv4 (kể cả dạng ::ffff:a.b.c.d) giữ nguyên.
 */
export function ipBucket(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  const groups = [...left, ...Array<string>(zeros).fill('0'), ...right];
  const prefix = groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16));
  return `${prefix.join(':')}::/64`;
}

export async function hashIp(request: Request, salt: string): Promise<string> {
  // Cloudflare luôn đặt header này; nếu thiếu thì mọi người dùng chung một hạn mức.
  const ip = ipBucket(request.headers.get('CF-Connecting-IP') ?? 'unknown');
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(ip)));
}

/** Băm clientId (UUID ngẫu nhiên) để không lưu giá trị gốc. */
export async function hashClient(request: Request): Promise<string> {
  const clientId = request.headers.get(CLIENT_ID_HEADER) ?? '';
  if (!CLIENT_ID_PATTERN.test(clientId)) throw new HttpError(400, 'bad_client', ERROR_MESSAGES.badClient);
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(clientId.toLowerCase())));
}
