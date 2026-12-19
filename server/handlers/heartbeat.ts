import type { SiteStats } from '../../shared/stats';
import { SERVER_CONFIG } from '../config';
import { guard, json } from '../http';
import { hashClient, hashIp, requireSalt } from '../identity';
import type { Env } from '../types';

const UPSERT_PRESENCE = `
INSERT INTO presence (client_hash, ip_hash, last_seen) VALUES (?, ?, ?)
ON CONFLICT(client_hash) DO UPDATE SET ip_hash = excluded.ip_hash, last_seen = excluded.last_seen`;

const UPSERT_VISITOR = `
INSERT INTO visitors (client_hash, ip_hash, first_seen, last_seen, visit_count)
VALUES (?, ?, ?, ?, 1)
ON CONFLICT(client_hash) DO UPDATE SET
  ip_hash = excluded.ip_hash,
  last_seen = excluded.last_seen,
  visit_count = CASE
    WHEN excluded.last_seen - visitors.last_seen > ? THEN visitors.visit_count + 1
    ELSE visitors.visit_count
  END`;

const DELETE_STALE = 'DELETE FROM presence WHERE last_seen < ?';

// Mỗi IP chỉ tính tối đa N trình duyệt để không bơm số bằng nhiều clientId từ một máy,
// nhưng vẫn đếm đủ một nhà hay văn phòng dùng chung IP.
const COUNT_ONLINE = `
SELECT COALESCE(SUM(MIN(n, ?)), 0) AS online
FROM (SELECT COUNT(*) AS n FROM presence GROUP BY ip_hash)`;

const COUNT_WISHES = `
SELECT
  (SELECT COUNT(*) FROM wishes WHERE status = 'visible') AS wishes,
  (SELECT COALESCE(SUM(delivered_count), 0) FROM wishes) AS delivered`;

export function heartbeat(request: Request, env: Env, now: number = Date.now()): Promise<Response> {
  return guard(async () => {
    const salt = requireSalt(env);
    const clientHash = await hashClient(request);
    const ipHash = await hashIp(request, salt);
    await env.DB.prepare(UPSERT_PRESENCE).bind(clientHash, ipHash, now).run();
    await env.DB.prepare(UPSERT_VISITOR)
      .bind(clientHash, ipHash, now, now, SERVER_CONFIG.visitorSessionGapMs)
      .run();
    await env.DB.prepare(DELETE_STALE)
      .bind(now - SERVER_CONFIG.onlineWindowMs)
      .run();
    const online = await env.DB.prepare(COUNT_ONLINE)
      .bind(SERVER_CONFIG.presenceMaxPerIp)
      .first<{ online: number }>();
    const totals = await env.DB.prepare(COUNT_WISHES).first<{ wishes: number; delivered: number }>();
    const stats: SiteStats = {
      online: Number(online?.online ?? 1),
      wishes: Number(totals?.wishes ?? 0),
      delivered: Number(totals?.delivered ?? 0),
    };
    return json(stats);
  });
}
