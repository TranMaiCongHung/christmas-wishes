import { ERROR_MESSAGES, SERVER_CONFIG } from '../config';
import { guard, HttpError, json, readJson } from '../http';
import { hashClient, hashIp, requireSalt } from '../identity';
import { verifyTurnstile } from '../turnstile';
import type { Env } from '../types';
import { parseNewWish } from '../validation';

// Đếm và chèn trong cùng một câu lệnh, nên các request đồng thời không vượt được giới hạn.
const INSERT_IF_ALLOWED = `
INSERT INTO wishes (content, author, client_hash, ip_hash, created_at)
SELECT ?, ?, ?, ?, ?
WHERE (SELECT COUNT(*) FROM wishes WHERE ip_hash = ? AND created_at > ?) < ?
RETURNING id`;

export function createWish(request: Request, env: Env, now: number = Date.now()): Promise<Response> {
  return guard(async () => {
    const salt = requireSalt(env);
    const clientHash = await hashClient(request);
    const { content, author, turnstileToken } = parseNewWish(await readJson(request));
    await verifyTurnstile(env, request, turnstileToken);
    const ipHash = await hashIp(request, salt);
    const row = await env.DB.prepare(INSERT_IF_ALLOWED)
      .bind(
        content,
        author,
        clientHash,
        ipHash,
        now,
        ipHash,
        now - SERVER_CONFIG.rateLimitWindowMs,
        SERVER_CONFIG.rateLimitMax,
      )
      .first<{ id: string }>();
    if (!row) throw new HttpError(429, 'rate_limit', ERROR_MESSAGES.rateLimit);
    return json({ ok: true }, 201);
  });
}
