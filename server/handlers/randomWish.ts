import type { Wish } from '../../shared/wish';
import { ERROR_MESSAGES, SERVER_CONFIG } from '../config';
import { guard, HttpError, json } from '../http';
import { hashClient, hashIp, requireSalt } from '../identity';
import type { Env } from '../types';

const DELETE_STALE_RANDOM = 'DELETE FROM random_requests WHERE created_at < ?';

// Đếm và chèn trong cùng một câu lệnh, nên các request đồng thời không vượt được giới hạn.
const INSERT_RANDOM_IF_ALLOWED = `
INSERT INTO random_requests (ip_hash, created_at)
SELECT ?, ?
WHERE (SELECT COUNT(*) FROM random_requests WHERE ip_hash = ? AND created_at > ?) < ?
RETURNING id`;

// Một câu lệnh duy nhất nên việc chọn và tăng delivered_count là nguyên tử.
const PICK_WISH = `
UPDATE wishes SET delivered_count = delivered_count + 1
WHERE id = (
  SELECT id FROM wishes
  WHERE status = 'visible' AND (client_hash IS NULL OR client_hash <> ?)
  ORDER BY delivered_count, RANDOM()
  LIMIT 1
)
RETURNING id, content, author`;

export function randomWish(request: Request, env: Env, now: number = Date.now()): Promise<Response> {
  return guard(async () => {
    const salt = requireSalt(env);
    const clientHash = await hashClient(request);
    const ipHash = await hashIp(request, salt);
    const windowStart = now - SERVER_CONFIG.randomLimitWindowMs;
    await env.DB.prepare(DELETE_STALE_RANDOM).bind(windowStart).run();
    const allowed = await env.DB.prepare(INSERT_RANDOM_IF_ALLOWED)
      .bind(ipHash, now, ipHash, windowStart, SERVER_CONFIG.randomLimitMax)
      .first<{ id: number }>();
    if (!allowed) throw new HttpError(429, 'rate_limit', ERROR_MESSAGES.randomRateLimit);
    const wish = await env.DB.prepare(PICK_WISH).bind(clientHash).first<Wish>();
    return json({ wish });
  });
}
