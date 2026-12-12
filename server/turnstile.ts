import { ERROR_MESSAGES, SERVER_CONFIG } from './config';
import { HttpError } from './http';
import type { Env } from './types';

/** Chỉ xác minh khi có TURNSTILE_SECRET; lỗi mạng tới siteverify cũng bị từ chối. */
export async function verifyTurnstile(env: Env, request: Request, token: string): Promise<void> {
  if (!env.TURNSTILE_SECRET) return;
  const rejected = new HttpError(403, 'turnstile', ERROR_MESSAGES.turnstile);
  if (!token) throw rejected;
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);
  const response = await fetch(SERVER_CONFIG.turnstileVerifyUrl, { method: 'POST', body: form });
  const result = (await response.json()) as { success?: boolean };
  if (result.success !== true) throw rejected;
}
