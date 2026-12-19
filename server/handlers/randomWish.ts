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

// Chọn nguyên tử một thư thật chưa từng gửi cho client này và không phải thư của chính họ.
const PICK_REAL_WISH = `
UPDATE wishes SET delivered_count = delivered_count + 1
WHERE id = (
  SELECT id FROM wishes
  WHERE status = 'visible'
    AND client_hash IS NOT NULL
    AND client_hash <> ?
    AND NOT EXISTS (
      SELECT 1 FROM wish_deliveries d
      WHERE d.wish_id = wishes.id AND d.client_hash = ?
    )
  ORDER BY delivered_count, RANDOM()
  LIMIT 1
)
RETURNING id, content, author`;

// Chọn nguyên tử một thư mẫu chưa từng gửi cho client này.
const PICK_SEED_WISH = `
UPDATE wishes SET delivered_count = delivered_count + 1
WHERE id = (
  SELECT id FROM wishes
  WHERE status = 'visible'
    AND client_hash IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM wish_deliveries d
      WHERE d.wish_id = wishes.id AND d.client_hash = ?
    )
  ORDER BY delivered_count, RANDOM()
  LIMIT 1
)
RETURNING id, content, author`;

const RECORD_DELIVERY = `
INSERT OR IGNORE INTO wish_deliveries (wish_id, client_hash, delivered_at)
VALUES (?, ?, ?)`;

export function randomWish(
  request: Request,
  env: Env,
  now: number = Date.now(),
  random: () => number = Math.random,
): Promise<Response> {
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

    const preferReal = random() < SERVER_CONFIG.realWishWeight;
    const pickReal = () => env.DB.prepare(PICK_REAL_WISH).bind(clientHash, clientHash).first<Wish>();
    const pickSeed = () => env.DB.prepare(PICK_SEED_WISH).bind(clientHash).first<Wish>();

    let wish = preferReal ? await pickReal() : await pickSeed();
    if (!wish) {
      wish = preferReal ? await pickSeed() : await pickReal();
    }
    if (wish) {
      await env.DB.prepare(RECORD_DELIVERY).bind(wish.id, clientHash, now).run();
    }
    return json({ wish });
  });
}
