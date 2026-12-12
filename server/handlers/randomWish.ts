import type { Wish } from '../../shared/wish';
import { guard, json } from '../http';
import { hashClient, requireSalt } from '../identity';
import type { Env } from '../types';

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

export function randomWish(request: Request, env: Env): Promise<Response> {
  return guard(async () => {
    requireSalt(env);
    const clientHash = await hashClient(request);
    const wish = await env.DB.prepare(PICK_WISH).bind(clientHash).first<Wish>();
    return json({ wish });
  });
}
