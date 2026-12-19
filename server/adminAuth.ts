import { ERROR_MESSAGES, SERVER_CONFIG } from './config';
import { HttpError } from './http';
import type { Env } from './types';

const COOKIE_NAME = 'admin_session';
const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function signValue(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

/** So sánh hằng thời gian bằng cách băm SHA-256 hai chuỗi rồi XOR toàn bộ 32 byte. */
export async function timingSafeEqualText(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

export function requireAdminSecret(env: Env): string {
  if (!env.ADMIN_SECRET) throw new HttpError(503, 'admin_disabled', ERROR_MESSAGES.adminDisabled);
  return env.ADMIN_SECRET;
}

function isHttps(request: Request): boolean {
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return true;
  }
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

export async function createSessionCookie(request: Request, secret: string, now: number): Promise<string> {
  const exp = now + SERVER_CONFIG.adminSessionTtlMs;
  const sig = await signValue(`${COOKIE_NAME}.${exp}`, secret);
  const maxAge = Math.floor(SERVER_CONFIG.adminSessionTtlMs / 1000);
  const secure = isHttps(request) ? '; Secure' : '';
  return `${COOKIE_NAME}=${exp}.${sig}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie(request: Request): string {
  const secure = isHttps(request) ? '; Secure' : '';
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

export async function requireAdmin(request: Request, env: Env, now: number = Date.now()): Promise<void> {
  const secret = requireAdminSecret(env);
  const token = readCookie(request, COOKIE_NAME);
  if (!token) throw new HttpError(401, 'unauthorized', ERROR_MESSAGES.adminUnauthorized);
  const dot = token.indexOf('.');
  if (dot <= 0) throw new HttpError(401, 'unauthorized', ERROR_MESSAGES.adminUnauthorized);
  const expRaw = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(expRaw) || !/^[0-9a-f]{64}$/.test(sig)) {
    throw new HttpError(401, 'unauthorized', ERROR_MESSAGES.adminUnauthorized);
  }
  const exp = Number(expRaw);
  if (!Number.isSafeInteger(exp) || exp <= now) {
    throw new HttpError(401, 'unauthorized', ERROR_MESSAGES.adminUnauthorized);
  }
  const expected = await signValue(`${COOKIE_NAME}.${expRaw}`, secret);
  if (!(await timingSafeEqualText(sig, expected))) {
    throw new HttpError(401, 'unauthorized', ERROR_MESSAGES.adminUnauthorized);
  }
}
