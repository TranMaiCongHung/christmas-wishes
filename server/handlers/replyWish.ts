import type { WishReply } from '../../shared/wish';
import { ERROR_MESSAGES, SERVER_CONFIG } from '../config';
import { guard, HttpError, json, readJson } from '../http';
import { hashClient, hashIp, requireSalt } from '../identity';
import type { Env } from '../types';
import { parseNewReply } from '../validation';

const FIND_VISIBLE_WISH = "SELECT id, client_hash AS clientHash FROM wishes WHERE id = ? AND status = 'visible'";
const FIND_EXISTING_REPLY = 'SELECT id FROM replies WHERE wish_id = ? AND client_hash = ?';

// Đếm và chèn trong cùng một câu lệnh, đồng thời loại trùng (wish_id, client_hash) bằng UNIQUE.
const INSERT_REPLY_IF_ALLOWED = `
INSERT OR IGNORE INTO replies (wish_id, content, client_hash, ip_hash, created_at)
SELECT ?, ?, ?, ?, ?
WHERE (SELECT COUNT(*) FROM replies WHERE ip_hash = ? AND created_at > ?) < ?
RETURNING id, content, created_at AS createdAt`;

export function replyWish(
  request: Request,
  env: Env,
  wishId: string,
  now: number = Date.now(),
): Promise<Response> {
  return guard(async () => {
    const salt = requireSalt(env);
    const clientHash = await hashClient(request);
    const { content } = parseNewReply(await readJson(request));

    const wish = await env.DB.prepare(FIND_VISIBLE_WISH)
      .bind(wishId)
      .first<{ id: string; clientHash: string | null }>();
    if (!wish) throw new HttpError(404, 'not_found', ERROR_MESSAGES.notFound);
    if (wish.clientHash === clientHash) {
      throw new HttpError(403, 'own_wish', ERROR_MESSAGES.replyOwnWish);
    }

    const existing = await env.DB.prepare(FIND_EXISTING_REPLY).bind(wishId, clientHash).first<{ id: string }>();
    if (existing) throw new HttpError(409, 'already_replied', ERROR_MESSAGES.replyAlreadySent);

    const ipHash = await hashIp(request, salt);
    const row = await env.DB.prepare(INSERT_REPLY_IF_ALLOWED)
      .bind(wishId, content, clientHash, ipHash, now, ipHash, now - SERVER_CONFIG.replyLimitWindowMs, SERVER_CONFIG.replyLimitMax)
      .first<WishReply>();

    if (!row) {
      const raced = await env.DB.prepare(FIND_EXISTING_REPLY).bind(wishId, clientHash).first<{ id: string }>();
      if (raced) throw new HttpError(409, 'already_replied', ERROR_MESSAGES.replyAlreadySent);
      throw new HttpError(429, 'rate_limit', ERROR_MESSAGES.replyRateLimit);
    }

    return json({ ok: true, reply: row }, 201);
  });
}
