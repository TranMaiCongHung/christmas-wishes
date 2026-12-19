import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AdminOverview, AdminWishRepliesDetail } from '../../shared/admin';
import {
  adminDeleteReply,
  adminDeleteWish,
  adminLogin,
  adminLogout,
  adminOverview,
  adminUpdateWish,
  adminWishReplies,
} from '../../server/handlers/admin';
import { createWish } from '../../server/handlers/createWish';
import { heartbeat } from '../../server/handlers/heartbeat';
import { randomWish } from '../../server/handlers/randomWish';
import { replyWish } from '../../server/handlers/replyWish';
import { reportWish } from '../../server/handlers/reportWish';
import type { Env } from '../../server/types';
import { createDatabase, toD1 } from './d1';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
const ADMIN_SECRET = 'super-secret-admin-key-for-tests';

let sqlite: DatabaseSync;
let env: Env;

beforeEach(() => {
  sqlite = createDatabase();
  env = { DB: toD1(sqlite), IP_HASH_SALT: 'test-salt', ADMIN_SECRET };
});

function req(
  url: string,
  options: { method?: string; ip?: string; client?: string; body?: unknown; cookie?: string } = {},
): Request {
  const headers: Record<string, string> = {
    'CF-Connecting-IP': options.ip ?? '1.1.1.1',
  };
  if (options.client) headers['X-Client-Id'] = options.client;
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  return new Request(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

async function loginAndGetCookie(now: number): Promise<string> {
  const res = await adminLogin(
    req('https://example.test/api/admin/login', { method: 'POST', body: { token: ADMIN_SECRET } }),
    env,
    now,
  );
  expect(res.status).toBe(200);
  const setCookie = res.headers.get('Set-Cookie') ?? '';
  expect(setCookie).toContain('HttpOnly');
  expect(setCookie).toContain('SameSite=Strict');
  expect(setCookie).toContain('Secure');
  return setCookie.split(';')[0];
}

describe('admin authentication', () => {
  it('fails closed with 503 when ADMIN_SECRET is missing', async () => {
    const noSecretEnv: Env = { DB: env.DB, IP_HASH_SALT: 'test-salt' };
    expect(
      (
        await adminLogin(
          req('https://example.test/api/admin/login', { method: 'POST', body: { token: 'x' } }),
          noSecretEnv,
        )
      ).status,
    ).toBe(503);
    expect((await adminOverview(req('https://example.test/api/admin/overview'), noSecretEnv)).status).toBe(503);
  });

  it('rejects bad tokens and rate limits after 5 failures', async () => {
    const now = 1_700_000_000_000;
    for (let i = 0; i < 5; i += 1) {
      const res = await adminLogin(
        req('https://example.test/api/admin/login', { method: 'POST', ip: '9.9.9.9', body: { token: 'wrong' } }),
        env,
        now,
      );
      expect(res.status).toBe(401);
    }
    const blocked = await adminLogin(
      req('https://example.test/api/admin/login', { method: 'POST', ip: '9.9.9.9', body: { token: ADMIN_SECRET } }),
      env,
      now + 1000,
    );
    expect(blocked.status).toBe(429);

    // IP khác vẫn đăng nhập được.
    const other = await adminLogin(
      req('https://example.test/api/admin/login', { method: 'POST', ip: '8.8.8.8', body: { token: ADMIN_SECRET } }),
      env,
      now + 1000,
    );
    expect(other.status).toBe(200);
  });

  it('requires a valid session cookie on protected endpoints', async () => {
    expect((await adminOverview(req('https://example.test/api/admin/overview'), env)).status).toBe(401);
    expect(
      (
        await adminUpdateWish(
          req('https://example.test/api/admin/wishes/abc', { method: 'PATCH', body: { status: 'hidden' } }),
          env,
          'abc',
        )
      ).status,
    ).toBe(401);
    expect(
      (await adminDeleteWish(req('https://example.test/api/admin/wishes/abc', { method: 'DELETE' }), env, 'abc'))
        .status,
    ).toBe(401);
    expect(
      (await adminDeleteReply(req('https://example.test/api/admin/replies/abc', { method: 'DELETE' }), env, 'abc'))
        .status,
    ).toBe(401);
  });

  it('clears the cookie on logout', async () => {
    const res = await adminLogout(req('https://example.test/api/admin/logout', { method: 'POST' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('Set-Cookie')).toContain('Max-Age=0');
  });
});

describe('admin overview and moderation', () => {
  it('tracks visitors via heartbeat and returns full overview metrics without hashes', async () => {
    const now = 1_766_100_000_000;
    // Alice ghé lần 1, 5 phút sau vẫn tính 1 lượt; 35 phút sau tính lượt thứ 2.
    await heartbeat(req('https://example.test/api/stats/heartbeat', { method: 'POST', client: ALICE, ip: '1.1.1.1' }), env, now - 40 * 60_000);
    await heartbeat(req('https://example.test/api/stats/heartbeat', { method: 'POST', client: ALICE, ip: '1.1.1.1' }), env, now - 35 * 60_000);
    await heartbeat(req('https://example.test/api/stats/heartbeat', { method: 'POST', client: ALICE, ip: '1.1.1.1' }), env, now);
    await heartbeat(req('https://example.test/api/stats/heartbeat', { method: 'POST', client: BOB, ip: '2.2.2.2' }), env, now);

    // Gửi 1 lời chúc từ Alice, Bob bốc 1 lá thư và báo cáo.
    expect(
      (
        await createWish(
          req('https://example.test/api/wishes', {
            method: 'POST',
            client: ALICE,
            ip: '1.1.1.1',
            body: { content: 'Chúc Giáng sinh an lành nhé', author: 'Minh' },
          }),
          env,
          now,
        )
      ).status,
    ).toBe(201);

    const pickRes = await randomWish(
      req('https://example.test/api/wishes/random', { client: BOB, ip: '2.2.2.2' }),
      env,
      now,
    );
    const pickedId = ((await pickRes.json()) as { wish: { id: string } }).wish.id;
    await reportWish(
      req(`https://example.test/api/wishes/${pickedId}/report`, { method: 'POST', client: BOB, ip: '2.2.2.2' }),
      env,
      pickedId,
      now,
    );

    const aliceWishId = (sqlite.prepare("SELECT id FROM wishes WHERE author = 'Minh'").get() as { id: string }).id;
    expect(
      (
        await replyWish(
          req(`https://example.test/api/wishes/${aliceWishId}/reply`, {
            method: 'POST',
            client: BOB,
            ip: '2.2.2.2',
            body: { content: 'Cảm ơn Minh nhiều nha!' },
          }),
          env,
          aliceWishId,
          now,
        )
      ).status,
    ).toBe(201);

    const cookie = await loginAndGetCookie(now);
    const res = await adminOverview(
      req('https://example.test/api/admin/overview?filter=all', { cookie }),
      env,
      now,
    );
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/ip_hash|client_hash/);
    const data = JSON.parse(text) as AdminOverview;

    expect(data.summary).toMatchObject({
      online: 2,
      totalVisitors: 2,
      totalVisits: 3,
      visitors24h: 2,
      newVisitors24h: 2,
      totalWishes: 41,
      visibleWishes: 41,
      hiddenWishes: 0,
      userWishes: 1,
      seedWishes: 40,
      wishes24h: 1,
      totalDelivered: 1,
      openedLastHour: 1,
      totalReports: 1,
      reportedWishes: 1,
      totalReplies: 1,
      replies24h: 1,
      repliedWishes: 1,
    });
    expect(data.daily).toHaveLength(7);
    expect(data.daily[6]).toMatchObject({ wishesSent: 1, newVisitors: 2, repliesSent: 1 });
    expect(data.replies).toHaveLength(1);
    expect(data.replies[0]).toMatchObject({
      wishId: aliceWishId,
      wishContent: 'Chúc Giáng sinh an lành nhé',
      wishAuthor: 'Minh',
      wishIsSeed: false,
      content: 'Cảm ơn Minh nhiều nha!',
    });

    // Lọc theo người dùng gửi và tìm kiếm.
    const userOnly = (await (
      await adminOverview(
        req('https://example.test/api/admin/overview?filter=user&q=Minh', { cookie }),
        env,
        now,
      )
    ).json()) as AdminOverview;
    expect(userOnly.wishes).toHaveLength(1);
    expect(userOnly.wishes[0]).toMatchObject({ author: 'Minh', isSeed: false, replyCount: 1 });

    // Lọc theo bị báo cáo.
    const reported = (await (
      await adminOverview(req('https://example.test/api/admin/overview?filter=reported', { cookie }), env, now)
    ).json()) as AdminOverview;
    expect(reported.wishes).toHaveLength(1);
    expect(reported.wishes[0].id).toBe(pickedId);
  });

  it('hides, restores (clearing reports), and deletes wishes', async () => {
    const now = 1_766_100_000_000;
    const cookie = await loginAndGetCookie(now);
    const id = (sqlite.prepare('SELECT id FROM wishes LIMIT 1').get() as { id: string }).id;
    await reportWish(
      req(`https://example.test/api/wishes/${id}/report`, { method: 'POST', client: BOB, ip: '2.2.2.2' }),
      env,
      id,
      now,
    );

    expect(
      (
        await adminUpdateWish(
          req(`https://example.test/api/admin/wishes/${id}`, {
            method: 'PATCH',
            cookie,
            body: { status: 'hidden' },
          }),
          env,
          id,
          now,
        )
      ).status,
    ).toBe(200);
    expect((sqlite.prepare('SELECT status FROM wishes WHERE id = ?').get(id) as { status: string }).status).toBe(
      'hidden',
    );

    expect(
      (
        await adminUpdateWish(
          req(`https://example.test/api/admin/wishes/${id}`, {
            method: 'PATCH',
            cookie,
            body: { status: 'visible' },
          }),
          env,
          id,
          now,
        )
      ).status,
    ).toBe(200);
    expect(sqlite.prepare('SELECT status, report_count FROM wishes WHERE id = ?').get(id)).toMatchObject({
      status: 'visible',
      report_count: 0,
    });
    expect((sqlite.prepare('SELECT COUNT(*) AS n FROM reports WHERE wish_id = ?').get(id) as { n: number }).n).toBe(0);

    expect(
      (await adminDeleteWish(req(`https://example.test/api/admin/wishes/${id}`, { method: 'DELETE', cookie }), env, id, now))
        .status,
    ).toBe(200);
    expect(sqlite.prepare('SELECT id FROM wishes WHERE id = ?').get(id)).toBeUndefined();
    expect(
      (await adminDeleteWish(req(`https://example.test/api/admin/wishes/${id}`, { method: 'DELETE', cookie }), env, id, now))
        .status,
    ).toBe(404);
  });

  it('deletes replies and returns 404 for unknown reply ids', async () => {
    const now = 1_766_100_000_000;
    const cookie = await loginAndGetCookie(now);
    const wishId = (sqlite.prepare('SELECT id FROM wishes LIMIT 1').get() as { id: string }).id;
    const replyRes = await replyWish(
      req(`https://example.test/api/wishes/${wishId}/reply`, {
        method: 'POST',
        client: BOB,
        ip: '2.2.2.2',
        body: { content: 'Hồi âm cần xoá' },
      }),
      env,
      wishId,
      now,
    );
    const replyId = ((await replyRes.json()) as { reply: { id: string } }).reply.id;

    expect(
      (
        await adminDeleteReply(
          req(`https://example.test/api/admin/replies/${replyId}`, { method: 'DELETE', cookie }),
          env,
          replyId,
          now,
        )
      ).status,
    ).toBe(200);
    expect(sqlite.prepare('SELECT id FROM replies WHERE id = ?').get(replyId)).toBeUndefined();
    expect(
      (
        await adminDeleteReply(
          req(`https://example.test/api/admin/replies/${replyId}`, { method: 'DELETE', cookie }),
          env,
          replyId,
          now,
        )
      ).status,
    ).toBe(404);
  });

  it('paginates wishes and clamps out-of-range page numbers', async () => {
    const now = 1_766_100_000_000;
    const cookie = await loginAndGetCookie(now);

    const page1 = (await (
      await adminOverview(req('https://example.test/api/admin/overview?page=1&pageSize=15', { cookie }), env, now)
    ).json()) as AdminOverview;
    expect(page1.wishes).toHaveLength(15);
    expect(page1.wishesPagination).toEqual({
      page: 1,
      pageSize: 15,
      total: 40,
      totalPages: 3,
    });

    const page2 = (await (
      await adminOverview(req('https://example.test/api/admin/overview?page=2&pageSize=15', { cookie }), env, now)
    ).json()) as AdminOverview;
    expect(page2.wishes).toHaveLength(15);
    expect(page2.wishesPagination.page).toBe(2);
    const ids1 = new Set(page1.wishes.map((w) => w.id));
    expect(page2.wishes.every((w) => !ids1.has(w.id))).toBe(true);

    const pageLast = (await (
      await adminOverview(req('https://example.test/api/admin/overview?page=99&pageSize=15', { cookie }), env, now)
    ).json()) as AdminOverview;
    expect(pageLast.wishes).toHaveLength(10);
    expect(pageLast.wishesPagination.page).toBe(3);
  });

  it('paginates replies and clamps out-of-range reply page numbers', async () => {
    const now = 1_766_100_000_000;
    const cookie = await loginAndGetCookie(now);
    const wishIds = (sqlite.prepare('SELECT id FROM wishes LIMIT 12').all() as { id: string }[]).map((r) => r.id);
    for (let i = 0; i < 12; i += 1) {
      await replyWish(
        req(`https://example.test/api/wishes/${wishIds[i]}/reply`, {
          method: 'POST',
          client: BOB,
          ip: `10.0.0.${i + 1}`,
          body: { content: `Hồi âm số ${i + 1}` },
        }),
        env,
        wishIds[i],
        now + i,
      );
    }

    const r1 = (await (
      await adminOverview(
        req('https://example.test/api/admin/overview?replyPage=1&replyPageSize=10', { cookie }),
        env,
        now + 100,
      )
    ).json()) as AdminOverview;
    expect(r1.replies).toHaveLength(10);
    expect(r1.repliesPagination).toEqual({
      page: 1,
      pageSize: 10,
      total: 12,
      totalPages: 2,
    });

    const r2 = (await (
      await adminOverview(
        req('https://example.test/api/admin/overview?replyPage=2&replyPageSize=10', { cookie }),
        env,
        now + 100,
      )
    ).json()) as AdminOverview;
    expect(r2.replies).toHaveLength(2);
    expect(r2.repliesPagination.page).toBe(2);
    const rIds1 = new Set(r1.replies.map((r) => r.id));
    expect(r2.replies.every((r) => !rIds1.has(r.id))).toBe(true);

    const rLast = (await (
      await adminOverview(
        req('https://example.test/api/admin/overview?replyPage=99&replyPageSize=10', { cookie }),
        env,
        now + 100,
      )
    ).json()) as AdminOverview;
    expect(rLast.replies).toHaveLength(2);
    expect(rLast.repliesPagination.page).toBe(2);
  });

  it('returns wish replies detail for popup modal and guards auth/404', async () => {
    const now = 1_766_100_000_000;
    const wishId = (sqlite.prepare('SELECT id FROM wishes LIMIT 1').get() as { id: string }).id;
    expect(
      (await adminWishReplies(req(`https://example.test/api/admin/wishes/${wishId}/replies`), env, wishId, now))
        .status,
    ).toBe(401);

    const cookie = await loginAndGetCookie(now);
    expect(
      (
        await adminWishReplies(
          req('https://example.test/api/admin/wishes/missing/replies', { cookie }),
          env,
          'missing',
          now,
        )
      ).status,
    ).toBe(404);

    await replyWish(
      req(`https://example.test/api/wishes/${wishId}/reply`, {
        method: 'POST',
        client: ALICE,
        ip: '1.1.1.1',
        body: { content: 'Hồi âm cũ hơn' },
      }),
      env,
      wishId,
      now,
    );
    await replyWish(
      req(`https://example.test/api/wishes/${wishId}/reply`, {
        method: 'POST',
        client: BOB,
        ip: '2.2.2.2',
        body: { content: 'Hồi âm mới nhất' },
      }),
      env,
      wishId,
      now + 1000,
    );

    const res = await adminWishReplies(
      req(`https://example.test/api/admin/wishes/${wishId}/replies`, { cookie }),
      env,
      wishId,
      now + 2000,
    );
    expect(res.status).toBe(200);
    const raw = await res.text();
    expect(raw).not.toMatch(/client_hash|ip_hash/);
    const detail = JSON.parse(raw) as AdminWishRepliesDetail;
    expect(detail.wish.id).toBe(wishId);
    expect(detail.replies.map((r) => r.content)).toEqual(['Hồi âm mới nhất', 'Hồi âm cũ hơn']);
  });
});
