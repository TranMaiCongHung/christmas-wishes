import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { heartbeat } from '../../server/handlers/heartbeat';
import { randomWish } from '../../server/handlers/randomWish';
import type { Env } from '../../server/types';
import type { SiteStats } from '../../shared/stats';
import { createDatabase, toD1 } from './d1';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
const T0 = 1_800_000_000_000;

let sqlite: DatabaseSync;
let env: Env;

beforeEach(() => {
  sqlite = createDatabase();
  env = { DB: toD1(sqlite), IP_HASH_SALT: 'test-salt' };
});

const beat = (client: string, ip: string, now = T0, target: Env = env) =>
  heartbeat(
    new Request('https://example.test/api/stats/heartbeat', {
      method: 'POST',
      headers: { 'X-Client-Id': client, 'CF-Connecting-IP': ip },
    }),
    target,
    now,
  );

const stats = async (response: Response) => (await response.json()) as SiteStats;

/** UUID v4 hợp lệ thứ n. */
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('POST heartbeat', () => {
  it('counts the caller as online and reports seed totals', async () => {
    const response = await beat(ALICE, '1.1.1.1');
    expect(response.status).toBe(200);
    expect(await stats(response)).toEqual({ online: 1, wishes: 40, delivered: 0 });
  });

  it('counts two clients and ignores repeats from the same client', async () => {
    await beat(ALICE, '1.1.1.1');
    expect((await stats(await beat(ALICE, '1.1.1.1', T0 + 1000))).online).toBe(1);
    expect((await stats(await beat(BOB, '2.2.2.2', T0 + 2000))).online).toBe(2);
  });

  it('drops clients older than the window and deletes their rows', async () => {
    await beat(ALICE, '1.1.1.1');
    expect((await stats(await beat(BOB, '2.2.2.2', T0 + 134_000))).online).toBe(2);
    expect((await stats(await beat(BOB, '2.2.2.2', T0 + 136_000))).online).toBe(1);
    const row = sqlite.prepare('SELECT COUNT(*) AS n FROM presence').get() as { n: number };
    expect(Number(row.n)).toBe(1);
  });

  it('caps the count per IP', async () => {
    for (let i = 1; i <= 6; i++) await beat(uuid(i), '3.3.3.3');
    expect((await stats(await beat(uuid(7), '3.3.3.3'))).online).toBe(5);
    expect((await stats(await beat(ALICE, '1.1.1.1'))).online).toBe(6);
  });

  it('reports delivered after a wish is picked', async () => {
    await randomWish(
      new Request('https://example.test/api/wishes/random', {
        headers: { 'X-Client-Id': BOB, 'CF-Connecting-IP': '9.9.9.9' },
      }),
      env,
    );
    expect((await stats(await beat(ALICE, '1.1.1.1'))).delivered).toBe(1);
  });

  it('stores only hashes', async () => {
    await beat(ALICE, '1.1.1.1');
    const row = sqlite.prepare('SELECT * FROM presence').get() as Record<string, string>;
    expect(JSON.stringify(row)).not.toContain(ALICE);
    expect(JSON.stringify(row)).not.toContain('1.1.1.1');
  });

  it('rejects a bad client id', async () => {
    expect((await beat('nope', '1.1.1.1')).status).toBe(400);
  });

  it('fails closed without the salt', async () => {
    expect((await beat(ALICE, '1.1.1.1', T0, { DB: env.DB })).status).toBe(500);
  });
});
