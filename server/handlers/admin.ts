import type {
  AdminDailyPoint,
  AdminOverview,
  AdminReplyRow,
  AdminWishFilter,
  AdminWishRepliesDetail,
  AdminWishRow,
} from '../../shared/admin';
import {
  clearSessionCookie,
  createSessionCookie,
  requireAdmin,
  requireAdminSecret,
  timingSafeEqualText,
} from '../adminAuth';
import { ERROR_MESSAGES, SERVER_CONFIG } from '../config';
import { guard, HttpError, json, readJson } from '../http';
import { hashIp, requireSalt } from '../identity';
import type { Env } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const VN_OFFSET_MS = 7 * HOUR_MS;

const DELETE_STALE_LOGIN = 'DELETE FROM admin_login_attempts WHERE created_at < ?';
const COUNT_LOGIN_ATTEMPTS = 'SELECT COUNT(*) AS n FROM admin_login_attempts WHERE ip_hash = ? AND created_at > ?';
const INSERT_LOGIN_ATTEMPT = 'INSERT INTO admin_login_attempts (ip_hash, created_at) VALUES (?, ?)';
const CLEAR_LOGIN_ATTEMPTS = 'DELETE FROM admin_login_attempts WHERE ip_hash = ?';

const DELETE_STALE_PRESENCE = 'DELETE FROM presence WHERE last_seen < ?';
const COUNT_ONLINE = `
SELECT COALESCE(SUM(MIN(n, ?)), 0) AS online
FROM (SELECT COUNT(*) AS n FROM presence GROUP BY ip_hash)`;

const VISITOR_STATS = `
SELECT
  COUNT(*) AS totalVisitors,
  COALESCE(SUM(visit_count), 0) AS totalVisits,
  COALESCE(SUM(CASE WHEN last_seen > ? THEN 1 ELSE 0 END), 0) AS visitors24h,
  COALESCE(SUM(CASE WHEN first_seen > ? THEN 1 ELSE 0 END), 0) AS newVisitors24h
FROM visitors`;

const WISH_STATS = `
SELECT
  COUNT(*) AS totalWishes,
  COALESCE(SUM(CASE WHEN status = 'visible' THEN 1 ELSE 0 END), 0) AS visibleWishes,
  COALESCE(SUM(CASE WHEN status = 'hidden' THEN 1 ELSE 0 END), 0) AS hiddenWishes,
  COALESCE(SUM(CASE WHEN client_hash IS NOT NULL THEN 1 ELSE 0 END), 0) AS userWishes,
  COALESCE(SUM(CASE WHEN client_hash IS NULL THEN 1 ELSE 0 END), 0) AS seedWishes,
  COALESCE(SUM(CASE WHEN client_hash IS NOT NULL AND created_at > ? THEN 1 ELSE 0 END), 0) AS wishes24h,
  COALESCE(SUM(delivered_count), 0) AS totalDelivered,
  COALESCE(SUM(CASE WHEN report_count > 0 THEN 1 ELSE 0 END), 0) AS reportedWishes
FROM wishes`;

const COUNT_REPORTS = 'SELECT COUNT(*) AS n FROM reports';
const COUNT_OPENED_HOUR = 'SELECT COUNT(*) AS n FROM random_requests WHERE created_at > ?';

const REPLY_STATS = `
SELECT
  COUNT(*) AS totalReplies,
  COALESCE(SUM(CASE WHEN created_at > ? THEN 1 ELSE 0 END), 0) AS replies24h,
  COUNT(DISTINCT wish_id) AS repliedWishes
FROM replies`;

const DAILY_WISHES = `
SELECT strftime('%Y-%m-%d', (created_at + ?) / 1000, 'unixepoch') AS date, COUNT(*) AS n
FROM wishes
WHERE client_hash IS NOT NULL AND created_at >= ?
GROUP BY date`;

const DAILY_VISITORS = `
SELECT strftime('%Y-%m-%d', (first_seen + ?) / 1000, 'unixepoch') AS date, COUNT(*) AS n
FROM visitors
WHERE first_seen >= ?
GROUP BY date`;

const DAILY_REPLIES = `
SELECT strftime('%Y-%m-%d', (created_at + ?) / 1000, 'unixepoch') AS date, COUNT(*) AS n
FROM replies
WHERE created_at >= ?
GROUP BY date`;

function withSetCookie(response: Response, cookie: string): Response {
  const headers = new Headers(response.headers);
  headers.set('Set-Cookie', cookie);
  return new Response(response.body, { status: response.status, headers });
}

function vnDateKey(timestampMs: number): string {
  const date = new Date(timestampMs + VN_OFFSET_MS);
  return date.toISOString().slice(0, 10);
}

function lastSevenDaysRange(now: number): { startMs: number; keys: string[] } {
  const vnNow = new Date(now + VN_OFFSET_MS);
  const startOfTodayVnUtc = Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate()) - VN_OFFSET_MS;
  const startMs = startOfTodayVnUtc - 6 * DAY_MS;
  const keys: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    keys.push(vnDateKey(startMs + i * DAY_MS));
  }
  return { startMs, keys };
}

function parseFilter(value: string | null): AdminWishFilter {
  if (value === 'user' || value === 'reported' || value === 'hidden' || value === 'seed') return value;
  return 'all';
}

function parsePositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function buildWishWhere(filter: AdminWishFilter, search: string): { clause: string; values: unknown[] } {
  const where: string[] = [];
  const values: unknown[] = [];

  if (filter === 'user') where.push('client_hash IS NOT NULL');
  else if (filter === 'seed') where.push('client_hash IS NULL');
  else if (filter === 'hidden') where.push("status = 'hidden'");
  else if (filter === 'reported') where.push('report_count > 0');

  if (search) {
    const escaped = search.replace(/[%_\\]/g, '\\$&');
    where.push("(content LIKE ? ESCAPE '\\' OR COALESCE(author, '') LIKE ? ESCAPE '\\')");
    const pattern = `%${escaped}%`;
    values.push(pattern, pattern);
  }

  return { clause: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '', values };
}

function buildWishListQuery(
  clause: string,
  values: unknown[],
  limit: number,
  offset: number,
): { sql: string; values: unknown[] } {
  const sql = `
SELECT
  id,
  content,
  author,
  status,
  delivered_count AS deliveredCount,
  (SELECT COUNT(*) FROM replies WHERE replies.wish_id = wishes.id) AS replyCount,
  report_count AS reportCount,
  CASE WHEN client_hash IS NULL THEN 1 ELSE 0 END AS isSeed,
  created_at AS createdAt
FROM wishes
${clause}
ORDER BY created_at DESC, rowid DESC
LIMIT ? OFFSET ?`;
  return { sql, values: [...values, limit, offset] };
}

function buildReplyWhere(search: string): { clause: string; values: unknown[] } {
  const where: string[] = [];
  const values: unknown[] = [];

  if (search) {
    const escaped = search.replace(/[%_\\]/g, '\\$&');
    where.push(
      "(r.content LIKE ? ESCAPE '\\' OR w.content LIKE ? ESCAPE '\\' OR COALESCE(w.author, '') LIKE ? ESCAPE '\\')",
    );
    const pattern = `%${escaped}%`;
    values.push(pattern, pattern, pattern);
  }

  return { clause: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '', values };
}

function buildReplyListQuery(
  clause: string,
  values: unknown[],
  limit: number,
  offset: number,
): { sql: string; values: unknown[] } {
  const sql = `
SELECT
  r.id,
  r.wish_id AS wishId,
  w.content AS wishContent,
  w.author AS wishAuthor,
  CASE WHEN w.client_hash IS NULL THEN 1 ELSE 0 END AS wishIsSeed,
  r.content,
  r.created_at AS createdAt
FROM replies r
JOIN wishes w ON w.id = r.wish_id
${clause}
ORDER BY r.created_at DESC, r.rowid DESC
LIMIT ? OFFSET ?`;
  return { sql, values: [...values, limit, offset] };
}

export function adminLogin(request: Request, env: Env, now: number = Date.now()): Promise<Response> {
  return guard(async () => {
    const secret = requireAdminSecret(env);
    const salt = requireSalt(env);
    const ipHash = await hashIp(request, salt);
    const windowStart = now - SERVER_CONFIG.adminLoginWindowMs;

    await env.DB.prepare(DELETE_STALE_LOGIN).bind(windowStart).run();
    const attempts = await env.DB.prepare(COUNT_LOGIN_ATTEMPTS)
      .bind(ipHash, windowStart)
      .first<{ n: number }>();
    if (Number(attempts?.n ?? 0) >= SERVER_CONFIG.adminLoginMaxAttempts) {
      throw new HttpError(429, 'rate_limit', ERROR_MESSAGES.adminRateLimit);
    }

    const body = await readJson(request);
    const token =
      body && typeof body === 'object' && !Array.isArray(body) && typeof (body as { token?: unknown }).token === 'string'
        ? (body as { token: string }).token.trim()
        : '';

    if (!token || !(await timingSafeEqualText(token, secret))) {
      await env.DB.prepare(INSERT_LOGIN_ATTEMPT).bind(ipHash, now).run();
      throw new HttpError(401, 'unauthorized', ERROR_MESSAGES.adminUnauthorized);
    }

    await env.DB.prepare(CLEAR_LOGIN_ATTEMPTS).bind(ipHash).run();
    const cookie = await createSessionCookie(request, secret, now);
    return withSetCookie(json({ ok: true }), cookie);
  });
}

export function adminLogout(request: Request): Promise<Response> {
  return guard(async () => withSetCookie(json({ ok: true }), clearSessionCookie(request)));
}

export function adminOverview(request: Request, env: Env, now: number = Date.now()): Promise<Response> {
  return guard(async () => {
    await requireAdmin(request, env, now);
    const url = new URL(request.url);
    const filter = parseFilter(url.searchParams.get('filter'));
    const search = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
    const requestedPage = parsePositiveInt(url.searchParams.get('page'), 1);
    const pageSize = Math.min(
      SERVER_CONFIG.adminWishesMaxPageSize,
      Math.max(10, parsePositiveInt(url.searchParams.get('pageSize'), SERVER_CONFIG.adminWishesPageSize)),
    );
    const requestedReplyPage = parsePositiveInt(url.searchParams.get('replyPage'), 1);
    const replyPageSize = Math.min(
      SERVER_CONFIG.adminRepliesMaxPageSize,
      Math.max(
        10,
        parsePositiveInt(url.searchParams.get('replyPageSize'), SERVER_CONFIG.adminRepliesPageSize),
      ),
    );

    await env.DB.prepare(DELETE_STALE_PRESENCE)
      .bind(now - SERVER_CONFIG.onlineWindowMs)
      .run();

    const dayAgo = now - DAY_MS;
    const hourAgo = now - HOUR_MS;
    const { startMs, keys } = lastSevenDaysRange(now);
    const wishWhere = buildWishWhere(filter, search);
    const replyWhere = buildReplyWhere(search);
    const [wishCountRow, replyCountRow] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) AS n FROM wishes ${wishWhere.clause}`)
        .bind(...wishWhere.values)
        .first<{ n: number }>(),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM replies r JOIN wishes w ON w.id = r.wish_id ${replyWhere.clause}`)
        .bind(...replyWhere.values)
        .first<{ n: number }>(),
    ]);
    const totalWishesFiltered = Number(wishCountRow?.n ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalWishesFiltered / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * pageSize;

    const totalRepliesFiltered = Number(replyCountRow?.n ?? 0);
    const replyTotalPages = Math.max(1, Math.ceil(totalRepliesFiltered / replyPageSize));
    const replyPage = Math.min(requestedReplyPage, replyTotalPages);
    const replyOffset = (replyPage - 1) * replyPageSize;

    const wishListQuery = buildWishListQuery(wishWhere.clause, wishWhere.values, pageSize, offset);
    const replyListQuery = buildReplyListQuery(replyWhere.clause, replyWhere.values, replyPageSize, replyOffset);

    const [
      onlineRow,
      visitorRow,
      wishRow,
      replyRow,
      reportRow,
      openedHourRow,
      dailyWishRows,
      dailyVisitorRows,
      dailyReplyRows,
      wishListRows,
      replyListRows,
    ] = await Promise.all([
      env.DB.prepare(COUNT_ONLINE).bind(SERVER_CONFIG.presenceMaxPerIp).first<{ online: number }>(),
      env.DB.prepare(VISITOR_STATS).bind(dayAgo, dayAgo).first<{
        totalVisitors: number;
        totalVisits: number;
        visitors24h: number;
        newVisitors24h: number;
      }>(),
      env.DB.prepare(WISH_STATS).bind(dayAgo).first<{
        totalWishes: number;
        visibleWishes: number;
        hiddenWishes: number;
        userWishes: number;
        seedWishes: number;
        wishes24h: number;
        totalDelivered: number;
        reportedWishes: number;
      }>(),
      env.DB.prepare(REPLY_STATS).bind(dayAgo).first<{
        totalReplies: number;
        replies24h: number;
        repliedWishes: number;
      }>(),
      env.DB.prepare(COUNT_REPORTS).first<{ n: number }>(),
      env.DB.prepare(COUNT_OPENED_HOUR).bind(hourAgo).first<{ n: number }>(),
      env.DB.prepare(DAILY_WISHES).bind(VN_OFFSET_MS, startMs).all<{ date: string; n: number }>(),
      env.DB.prepare(DAILY_VISITORS).bind(VN_OFFSET_MS, startMs).all<{ date: string; n: number }>(),
      env.DB.prepare(DAILY_REPLIES).bind(VN_OFFSET_MS, startMs).all<{ date: string; n: number }>(),
      env.DB.prepare(wishListQuery.sql)
        .bind(...wishListQuery.values)
        .all<{
          id: string;
          content: string;
          author: string | null;
          status: 'visible' | 'hidden';
          deliveredCount: number;
          replyCount: number;
          reportCount: number;
          isSeed: number;
          createdAt: number;
        }>(),
      env.DB.prepare(replyListQuery.sql)
        .bind(...replyListQuery.values)
        .all<{
          id: string;
          wishId: string;
          wishContent: string;
          wishAuthor: string | null;
          wishIsSeed: number;
          content: string;
          createdAt: number;
        }>(),
    ]);

    const wishByDay = new Map(dailyWishRows.results.map((row) => [row.date, Number(row.n)]));
    const visitorByDay = new Map(dailyVisitorRows.results.map((row) => [row.date, Number(row.n)]));
    const replyByDay = new Map(dailyReplyRows.results.map((row) => [row.date, Number(row.n)]));
    const daily: AdminDailyPoint[] = keys.map((date) => ({
      date,
      wishesSent: wishByDay.get(date) ?? 0,
      newVisitors: visitorByDay.get(date) ?? 0,
      repliesSent: replyByDay.get(date) ?? 0,
    }));

    const wishes: AdminWishRow[] = wishListRows.results.map((row) => ({
      id: row.id,
      content: row.content,
      author: row.author,
      status: row.status,
      deliveredCount: Number(row.deliveredCount),
      replyCount: Number(row.replyCount),
      reportCount: Number(row.reportCount),
      isSeed: Number(row.isSeed) === 1,
      createdAt: Number(row.createdAt),
    }));

    const replies: AdminReplyRow[] = replyListRows.results.map((row) => ({
      id: row.id,
      wishId: row.wishId,
      wishContent: row.wishContent,
      wishAuthor: row.wishAuthor,
      wishIsSeed: Number(row.wishIsSeed) === 1,
      content: row.content,
      createdAt: Number(row.createdAt),
    }));

    const overview: AdminOverview = {
      summary: {
        online: Number(onlineRow?.online ?? 0),
        totalVisitors: Number(visitorRow?.totalVisitors ?? 0),
        totalVisits: Number(visitorRow?.totalVisits ?? 0),
        visitors24h: Number(visitorRow?.visitors24h ?? 0),
        newVisitors24h: Number(visitorRow?.newVisitors24h ?? 0),
        totalWishes: Number(wishRow?.totalWishes ?? 0),
        visibleWishes: Number(wishRow?.visibleWishes ?? 0),
        hiddenWishes: Number(wishRow?.hiddenWishes ?? 0),
        userWishes: Number(wishRow?.userWishes ?? 0),
        seedWishes: Number(wishRow?.seedWishes ?? 0),
        wishes24h: Number(wishRow?.wishes24h ?? 0),
        totalDelivered: Number(wishRow?.totalDelivered ?? 0),
        openedLastHour: Number(openedHourRow?.n ?? 0),
        totalReports: Number(reportRow?.n ?? 0),
        reportedWishes: Number(wishRow?.reportedWishes ?? 0),
        totalReplies: Number(replyRow?.totalReplies ?? 0),
        replies24h: Number(replyRow?.replies24h ?? 0),
        repliedWishes: Number(replyRow?.repliedWishes ?? 0),
      },
      daily,
      wishes,
      wishesPagination: {
        page,
        pageSize,
        total: totalWishesFiltered,
        totalPages,
      },
      replies,
      repliesPagination: {
        page: replyPage,
        pageSize: replyPageSize,
        total: totalRepliesFiltered,
        totalPages: replyTotalPages,
      },
      generatedAt: now,
    };

    return json(overview);
  });
}

export function adminUpdateWish(
  request: Request,
  env: Env,
  wishId: string,
  now: number = Date.now(),
): Promise<Response> {
  return guard(async () => {
    await requireAdmin(request, env, now);
    const body = await readJson(request);
    const status =
      body && typeof body === 'object' && !Array.isArray(body)
        ? (body as { status?: unknown }).status
        : undefined;
    if (status !== 'visible' && status !== 'hidden') {
      throw new HttpError(400, 'bad_status', ERROR_MESSAGES.badStatus);
    }
    const exists = await env.DB.prepare('SELECT id FROM wishes WHERE id = ?').bind(wishId).first();
    if (!exists) throw new HttpError(404, 'not_found', ERROR_MESSAGES.notFound);

    if (status === 'visible') {
      await env.DB.prepare('DELETE FROM reports WHERE wish_id = ?').bind(wishId).run();
      await env.DB.prepare("UPDATE wishes SET status = 'visible', report_count = 0 WHERE id = ?")
        .bind(wishId)
        .run();
    } else {
      await env.DB.prepare("UPDATE wishes SET status = 'hidden' WHERE id = ?").bind(wishId).run();
    }
    return json({ ok: true });
  });
}

export function adminDeleteWish(
  request: Request,
  env: Env,
  wishId: string,
  now: number = Date.now(),
): Promise<Response> {
  return guard(async () => {
    await requireAdmin(request, env, now);
    const result = await env.DB.prepare('DELETE FROM wishes WHERE id = ?').bind(wishId).run();
    if (result.meta.changes === 0) throw new HttpError(404, 'not_found', ERROR_MESSAGES.notFound);
    return json({ ok: true });
  });
}

export function adminDeleteReply(
  request: Request,
  env: Env,
  replyId: string,
  now: number = Date.now(),
): Promise<Response> {
  return guard(async () => {
    await requireAdmin(request, env, now);
    const result = await env.DB.prepare('DELETE FROM replies WHERE id = ?').bind(replyId).run();
    if (result.meta.changes === 0) throw new HttpError(404, 'not_found', ERROR_MESSAGES.replyNotFound);
    return json({ ok: true });
  });
}

export function adminWishReplies(
  request: Request,
  env: Env,
  wishId: string,
  now: number = Date.now(),
): Promise<Response> {
  return guard(async () => {
    await requireAdmin(request, env, now);
    const wishRow = await env.DB.prepare(
      `SELECT id, content, author, CASE WHEN client_hash IS NULL THEN 1 ELSE 0 END AS isSeed, created_at AS createdAt
       FROM wishes WHERE id = ?`,
    )
      .bind(wishId)
      .first<{ id: string; content: string; author: string | null; isSeed: number; createdAt: number }>();
    if (!wishRow) throw new HttpError(404, 'not_found', ERROR_MESSAGES.notFound);

    const replyRows = await env.DB.prepare(
      `SELECT id, content, created_at AS createdAt
       FROM replies WHERE wish_id = ?
       ORDER BY created_at DESC, rowid DESC`,
    )
      .bind(wishId)
      .all<{ id: string; content: string; createdAt: number }>();

    const detail: AdminWishRepliesDetail = {
      wish: {
        id: wishRow.id,
        content: wishRow.content,
        author: wishRow.author,
        isSeed: Number(wishRow.isSeed) === 1,
        createdAt: Number(wishRow.createdAt),
      },
      replies: replyRows.results.map((row) => ({
        id: row.id,
        content: row.content,
        createdAt: Number(row.createdAt),
      })),
    };
    return json(detail);
  });
}
