import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWish } from '../../server/handlers/createWish';
import { myWishes } from '../../server/handlers/myWishes';
import { randomWish } from '../../server/handlers/randomWish';
import { replyWish } from '../../server/handlers/replyWish';
import { reportWish } from '../../server/handlers/reportWish';
import type { Env } from '../../server/types';
import type { ApiErrorBody, MyWishWithReplies, Wish, WishReply } from '../../shared/wish';
import { createDatabase, toD1 } from './d1';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';

let sqlite: DatabaseSync;
let env: Env;

beforeEach(() => {
  sqlite = createDatabase();
  env = { DB: toD1(sqlite), IP_HASH_SALT: 'test-salt' };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function request(method: string, client: string, ip: string, body?: string, type = 'application/json') {
  return new Request('https://example.test/api/wishes', {
    method,
    headers: { 'X-Client-Id': client, 'CF-Connecting-IP': ip, 'Content-Type': type },
    body,
  });
}

const post = (body: unknown, ip = '1.1.1.1', now?: number) =>
  createWish(request('POST', ALICE, ip, JSON.stringify(body)), env, now);

const report = (id: string, ip: string) => reportWish(request('POST', BOB, ip), env, id);

const reply = (id: string, client: string, body: unknown, ip = '2.2.2.2', now?: number) =>
  replyWish(request('POST', client, ip, JSON.stringify(body)), env, id, now);

const pick = async (client: string): Promise<Wish | null> => {
  const response = await randomWish(request('GET', client, '9.9.9.9'), env);
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  return ((await response.json()) as { wish: Wish | null }).wish;
};

const errorCode = async (response: Response) => ((await response.json()) as ApiErrorBody).error.code;

const count = (sql: string) => Number((sqlite.prepare(sql).get() as { n: number }).n);

const clearWishes = () => sqlite.exec('DELETE FROM wishes');

describe('GET random', () => {
  it('seeds 40 wishes', () => {
    expect(count('SELECT COUNT(*) AS n FROM wishes')).toBe(40);
  });

  it('never returns the caller own wish', async () => {
    clearWishes();
    expect((await post({ content: 'Chúc bạn vui' })).status).toBe(201);
    expect(await pick(ALICE)).toBeNull();
    expect((await pick(BOB))?.content).toBe('Chúc bạn vui');
  });

  it('prefers the least delivered wish and increments its counter', async () => {
    sqlite.exec(
      'UPDATE wishes SET delivered_count = 5; UPDATE wishes SET delivered_count = 1 WHERE rowid = 7',
    );
    const wish = await pick(BOB);
    const row = sqlite
      .prepare('SELECT rowid AS r, delivered_count AS d FROM wishes WHERE id = ?')
      .get(wish!.id);
    expect(row).toMatchObject({ r: 7, d: 2 });
  });

  it('skips hidden wishes and returns null for an empty pool', async () => {
    sqlite.exec("UPDATE wishes SET status = 'hidden'");
    expect(await pick(BOB)).toBeNull();
  });

  it('rejects a missing client id', async () => {
    const response = await randomWish(request('GET', 'nope', '1.1.1.1'), env);
    expect(response.status).toBe(400);
  });

  it('never returns a wish the same client has already received', async () => {
    clearWishes();
    expect((await post({ content: 'Thư 1' }, '1.1.1.1')).status).toBe(201);
    expect((await post({ content: 'Thư 2' }, '1.1.1.2')).status).toBe(201);

    const seen = new Set<string>();
    const first = await pick(BOB);
    const second = await pick(BOB);
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    seen.add(first!.id);
    seen.add(second!.id);
    expect(seen.size).toBe(2);
    expect(await pick(BOB)).toBeNull();

    // Khi có thư mới được gửi, người dùng lại bốc trúng thư mới đó.
    expect((await post({ content: 'Thư 3' }, '1.1.1.3')).status).toBe(201);
    expect((await pick(BOB))?.content).toBe('Thư 3');
    expect(await pick(BOB)).toBeNull();
  });

  it('prefers real user wishes over seed wishes according to weight', async () => {
    sqlite.exec('UPDATE wishes SET delivered_count = 0');
    expect((await post({ content: 'Thư người thật' }, '1.1.1.1')).status).toBe(201);
    // Đẩy delivered_count của thư thật lên cao hơn thư mẫu để chứng minh ưu tiên theo trọng số.
    sqlite.exec("UPDATE wishes SET delivered_count = 50 WHERE client_hash IS NOT NULL");

    const realRes = await randomWish(request('GET', BOB, '9.9.9.9'), env, 1_000_000_000, () => 0.1);
    const realWish = ((await realRes.json()) as { wish: Wish | null }).wish;
    expect(realWish?.content).toBe('Thư người thật');

    // Khi random >= realWishWeight thì có thể bốc thư mẫu.
    const seedRes = await randomWish(request('GET', BOB, '9.9.9.8'), env, 1_000_000_000, () => 0.95);
    const seedWish = ((await seedRes.json()) as { wish: Wish | null }).wish;
    expect(seedWish).not.toBeNull();
    expect(seedWish?.content).not.toBe('Thư người thật');

    // Khi hết thư thật chưa xem, vẫn fallback về thư mẫu kể cả khi preferReal = true.
    const fallbackRes = await randomWish(request('GET', BOB, '9.9.9.7'), env, 1_000_000_000, () => 0.05);
    const fallbackWish = ((await fallbackRes.json()) as { wish: Wish | null }).wish;
    expect(fallbackWish).not.toBeNull();
    expect(fallbackWish?.content).not.toBe('Thư người thật');
  });

  it('limits 10 per hour per IP, even concurrently', async () => {
    const now = 1_000_000_000;
    const responses = await Promise.all(
      Array.from({ length: 15 }, () => randomWish(request('GET', BOB, '1.1.1.1'), env, now)),
    );
    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(10);
    const blocked = responses.filter((response) => response.status === 429);
    expect(blocked).toHaveLength(5);
    expect(await errorCode(blocked[0])).toBe('rate_limit');
    expect(count('SELECT COALESCE(SUM(delivered_count), 0) AS n FROM wishes')).toBe(10);
    expect((await randomWish(request('GET', BOB, '2.2.2.2'), env, now)).status).toBe(200);
    expect((await randomWish(request('GET', BOB, '1.1.1.1'), env, now + 3_600_001)).status).toBe(200);
  });
});

describe('POST wishes', () => {
  it('stores sanitized text and only hashes of identity', async () => {
    clearWishes();
    const response = await post({ content: '  Chúc\u200b mừng\n\nnhé  ', author: ' An\u202e ' });
    expect(response.status).toBe(201);
    const row = sqlite.prepare('SELECT * FROM wishes').get() as Record<string, string>;
    expect(row).toMatchObject({ content: 'Chúc mừng nhé', author: 'An', status: 'visible' });
    expect(row.ip_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.client_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.client_hash).not.toContain(ALICE);
  });

  it('counts length in code points', async () => {
    expect((await post({ content: '🎄'.repeat(200) })).status).toBe(201);
    expect(await errorCode(await post({ content: '🎄'.repeat(201) }))).toBe('content_too_long');
    expect(await errorCode(await post({ content: 'ok', author: 'a'.repeat(31) }))).toBe('author_too_long');
  });

  it.each([
    [{ content: '   ' }, 'content_required'],
    [{ content: '\u200b\u2060' }, 'content_required'],
    [{ content: 123 }, 'bad_json'],
    [{ content: 'ok', author: {} }, 'bad_json'],
    [[], 'bad_json'],
    [{ content: 'vào abc.com nhé' }, 'link'],
    [{ content: 'ok', author: '0912 345 678' }, 'phone'],
    [{ content: 'ok', author: 'đm' }, 'profanity'],
    [{ content: 'mua bán ma túy giá rẻ' }, 'illegal'],
    [{ content: 'ok', author: 'nhà cái uy tín' }, 'illegal'],
    [{ content: 'ok', author: 'địt mẹ' }, 'profanity'],
  ])('rejects %j with %s', async (body, code) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe(code);
  });

  it('rejects wrong content type, broken JSON and oversized bodies', async () => {
    const send = (body: string, type?: string) =>
      createWish(request('POST', ALICE, '1.1.1.1', body, type), env);
    expect((await send('{"content":"a"}', 'text/plain')).status).toBe(415);
    expect((await send('{')).status).toBe(400);
    expect((await send(JSON.stringify({ content: 'a'.repeat(9000) }))).status).toBe(413);
  });

  it('limits 5 per hour per IP, even concurrently', async () => {
    const now = 1_000_000_000;
    const responses = await Promise.all(
      Array.from({ length: 12 }, () => post({ content: 'Vui nhé' }, '1.1.1.1', now)),
    );
    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(5);
    expect(statuses.filter((status) => status === 429)).toHaveLength(7);
    expect((await post({ content: 'Vui nhé' }, '2.2.2.2', now)).status).toBe(201);
    expect((await post({ content: 'Vui nhé' }, '1.1.1.1', now + 3_600_001)).status).toBe(201);
  });

  it('verifies Turnstile only when the secret is set', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: false })));
    vi.stubGlobal('fetch', fetchMock);
    expect((await post({ content: 'a' })).status).toBe(201);
    expect(fetchMock).not.toHaveBeenCalled();
    env = { ...env, TURNSTILE_SECRET: 'secret' };
    expect((await post({ content: 'a' })).status).toBe(403);
    expect((await post({ content: 'a', turnstileToken: 'bad' })).status).toBe(403);
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ success: true })));
    expect((await post({ content: 'a', turnstileToken: 'good' })).status).toBe(201);
  });

  it('does not leak internal errors', async () => {
    sqlite.exec('DROP TABLE reports; DROP TABLE wishes');
    const response = await post({ content: 'a' });
    expect(response.status).toBe(500);
    expect(await response.text()).not.toMatch(/sql|table|wishes/i);
  });
});

describe('POST report', () => {
  const state = () => sqlite.prepare('SELECT status, report_count AS n FROM wishes WHERE rowid = 1').get();
  const firstId = () => (sqlite.prepare('SELECT id FROM wishes WHERE rowid = 1').get() as { id: string }).id;

  it('counts one report per IP and hides at 3 distinct reports', async () => {
    const id = firstId();
    for (const ip of ['1.0.0.1', '1.0.0.1', '1.0.0.1', '1.0.0.2']) {
      expect((await report(id, ip)).status).toBe(200);
    }
    expect(state()).toMatchObject({ status: 'visible', n: 2 });
    await report(id, '1.0.0.3');
    expect(state()).toMatchObject({ status: 'hidden', n: 3 });
  });

  it('returns 404 for an unknown wish', async () => {
    expect((await report('missing', '1.0.0.1')).status).toBe(404);
    expect(count('SELECT COUNT(*) AS n FROM reports')).toBe(0);
  });

  it('requires the client header', async () => {
    const response = await reportWish(request('POST', '', '1.0.0.1'), env, firstId());
    expect(response.status).toBe(400);
  });
});

describe('POST reply', () => {
  const CHARLIE = '33333333-3333-4333-8333-333333333333';
  const seedId = () =>
    (sqlite.prepare('SELECT id FROM wishes WHERE client_hash IS NULL LIMIT 1').get() as { id: string }).id;
  const userWishId = async () => {
    expect((await post({ content: 'Chúc bạn an lành' })).status).toBe(201);
    return (sqlite.prepare('SELECT id FROM wishes WHERE client_hash IS NOT NULL LIMIT 1').get() as { id: string })
      .id;
  };

  it('saves a reply to a user wish and allows another client to reply once', async () => {
    const id = await userWishId();
    const res1 = await reply(id, BOB, { content: '  Cảm ơn bạn nhiều nha  ' }, '2.2.2.2');
    expect(res1.status).toBe(201);
    const body1 = (await res1.json()) as { ok: true; reply: WishReply };
    expect(body1.ok).toBe(true);
    expect(body1.reply.content).toBe('Cảm ơn bạn nhiều nha');
    expect(typeof body1.reply.id).toBe('string');
    expect(typeof body1.reply.createdAt).toBe('number');

    const res2 = await reply(id, CHARLIE, { content: 'Ấm lòng quá' }, '3.3.3.3');
    expect(res2.status).toBe(201);
    expect(count('SELECT COUNT(*) AS n FROM replies')).toBe(2);
  });

  it('allows replying to a seed wish', async () => {
    const id = seedId();
    const res = await reply(id, BOB, { content: 'Cảm ơn lá thư mẫu!' }, '2.2.2.2');
    expect(res.status).toBe(201);
    expect(count('SELECT COUNT(*) AS n FROM replies')).toBe(1);
  });

  it('rejects duplicate replies from the same client, even concurrently', async () => {
    const id = seedId();
    const responses = await Promise.all([
      reply(id, BOB, { content: 'Lần 1' }, '2.2.2.2'),
      reply(id, BOB, { content: 'Lần 2' }, '2.2.2.3'),
    ]);
    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409]);
    expect(count('SELECT COUNT(*) AS n FROM replies')).toBe(1);

    const again = await reply(id, BOB, { content: 'Lần 3' }, '2.2.2.4');
    expect(again.status).toBe(409);
    expect(await errorCode(again)).toBe('already_replied');
  });

  it('rejects replying to your own wish', async () => {
    const id = await userWishId();
    const res = await reply(id, ALICE, { content: 'Tự rep' }, '2.2.2.2');
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe('own_wish');
  });

  it('returns 404 for a missing or hidden wish', async () => {
    expect((await reply('missing', BOB, { content: 'Chào' })).status).toBe(404);
    const id = seedId();
    sqlite.prepare("UPDATE wishes SET status = 'hidden' WHERE id = ?").run(id);
    expect((await reply(id, BOB, { content: 'Chào' })).status).toBe(404);
  });

  it('validates empty, overly long, and moderated replies', async () => {
    const id = seedId();
    const empty = await reply(id, BOB, { content: '   \n  ' });
    expect(empty.status).toBe(400);
    expect(await errorCode(empty)).toBe('reply_required');

    const tooLong = await reply(id, BOB, { content: 'a'.repeat(201) });
    expect(tooLong.status).toBe(400);
    expect(await errorCode(tooLong)).toBe('reply_too_long');

    const link = await reply(id, BOB, { content: 'xem tại https://example.com' });
    expect(link.status).toBe(400);
    expect(await errorCode(link)).toBe('link');

    expect(count('SELECT COUNT(*) AS n FROM replies')).toBe(0);
  });

  it('limits 10 replies per hour per IP', async () => {
    const ids = (sqlite.prepare('SELECT id FROM wishes LIMIT 11').all() as { id: string }[]).map((r) => r.id);
    const now = 2_000_000_000;
    for (let i = 0; i < 10; i += 1) {
      expect((await reply(ids[i]!, BOB, { content: `Hồi âm ${i}` }, '4.4.4.4', now)).status).toBe(201);
    }
    const eleventh = await reply(ids[10]!, BOB, { content: 'Quá giới hạn' }, '4.4.4.4', now);
    expect(eleventh.status).toBe(429);
    expect(await errorCode(eleventh)).toBe('rate_limit');
    expect(count('SELECT COUNT(*) AS n FROM replies')).toBe(10);
  });
});

describe('GET mine', () => {
  const CHARLIE = '33333333-3333-4333-8333-333333333333';

  it('returns only the caller wishes with their replies newest first and no hashes', async () => {
    expect((await post({ content: 'Thư của Alice', author: 'Alice' }, '1.1.1.1', 1000)).status).toBe(201);
    expect(
      (
        await createWish(
          request('POST', BOB, '2.2.2.2', JSON.stringify({ content: 'Thư của Bob' })),
          env,
          2000,
        )
      ).status,
    ).toBe(201);

    const aliceWishId = (
      sqlite.prepare("SELECT id FROM wishes WHERE content = 'Thư của Alice'").get() as { id: string }
    ).id;
    expect((await reply(aliceWishId, BOB, { content: 'Hồi âm cũ' }, '2.2.2.2', 3000)).status).toBe(201);
    expect((await reply(aliceWishId, CHARLIE, { content: 'Hồi âm mới' }, '3.3.3.3', 4000)).status).toBe(201);

    const res = await myWishes(request('GET', ALICE, '1.1.1.1'), env);
    expect(res.status).toBe(200);
    const raw = await res.text();
    expect(raw).not.toMatch(/client_hash|ip_hash/);
    const body = JSON.parse(raw) as { wishes: MyWishWithReplies[] };
    expect(body.wishes).toHaveLength(1);
    expect(body.wishes[0]).toMatchObject({
      id: aliceWishId,
      content: 'Thư của Alice',
      author: 'Alice',
    });
    expect(body.wishes[0]!.replies.map((r) => r.content)).toEqual(['Hồi âm mới', 'Hồi âm cũ']);
  });

  it('rejects an invalid client id', async () => {
    const res = await myWishes(request('GET', 'not-a-uuid', '1.1.1.1'), env);
    expect(res.status).toBe(400);
  });
});

describe('missing IP_HASH_SALT', () => {
  it('fails closed with 500 on every endpoint', async () => {
    env = { DB: env.DB };
    const id = (sqlite.prepare('SELECT id FROM wishes LIMIT 1').get() as { id: string }).id;
    expect((await post({ content: 'a' })).status).toBe(500);
    expect((await report(id, '1.1.1.1')).status).toBe(500);
    expect((await reply(id, BOB, { content: 'a' })).status).toBe(500);
    expect((await myWishes(request('GET', ALICE, '1.1.1.1'), env)).status).toBe(500);
    expect((await randomWish(request('GET', BOB, '1.1.1.1'), env)).status).toBe(500);
    expect(count('SELECT COUNT(*) AS n FROM wishes')).toBe(40);
    expect(count('SELECT COUNT(*) AS n FROM reports')).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM replies')).toBe(0);
  });
});
