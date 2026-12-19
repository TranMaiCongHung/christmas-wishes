import type { MyWishWithReplies, WishReply } from '../../shared/wish';
import { guard, json } from '../http';
import { hashClient, requireSalt } from '../identity';
import type { Env } from '../types';

const SELECT_MY_WISHES = `
SELECT id, content, author, created_at AS createdAt
FROM wishes
WHERE client_hash = ?
ORDER BY created_at DESC, rowid DESC
LIMIT 50`;

const SELECT_MY_REPLIES = `
SELECT r.id, r.wish_id AS wishId, r.content, r.created_at AS createdAt
FROM replies r
JOIN wishes w ON w.id = r.wish_id
WHERE w.client_hash = ?
ORDER BY r.created_at DESC, r.rowid DESC`;

export function myWishes(request: Request, env: Env): Promise<Response> {
  return guard(async () => {
    requireSalt(env);
    const clientHash = await hashClient(request);

    const wishRows = await env.DB.prepare(SELECT_MY_WISHES)
      .bind(clientHash)
      .all<{ id: string; content: string; author: string | null; createdAt: number }>();

    if (wishRows.results.length === 0) {
      return json({ wishes: [] });
    }

    const replyRows = await env.DB.prepare(SELECT_MY_REPLIES)
      .bind(clientHash)
      .all<{ id: string; wishId: string; content: string; createdAt: number }>();

    const repliesByWish = new Map<string, WishReply[]>();
    for (const row of replyRows.results) {
      const list = repliesByWish.get(row.wishId) ?? [];
      list.push({
        id: row.id,
        content: row.content,
        createdAt: Number(row.createdAt),
      });
      repliesByWish.set(row.wishId, list);
    }

    const wishes: MyWishWithReplies[] = wishRows.results.map((wish) => ({
      id: wish.id,
      content: wish.content,
      author: wish.author,
      createdAt: Number(wish.createdAt),
      replies: repliesByWish.get(wish.id) ?? [],
    }));

    return json({ wishes });
  });
}
