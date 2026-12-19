import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NewReplyBody, Wish, WishReply } from '../../shared/wish';
import { ApiError } from '../../src/api/wishApi';
import type { KeyValueStore } from '../../src/types';
import { DailyWish } from '../../src/wishes/dailyWish';
import { createSafeStore } from '../../src/wishes/storage';

const KEY = 'daily';
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const wish: Wish = { id: 'w1', content: 'Chúc vui', author: null };

let data: Map<string, string>;
let store: KeyValueStore;
let now: Date;
const api = {
  fetchRandom: vi.fn<() => Promise<Wish | null>>(),
  report: vi.fn<(id: string) => Promise<void>>(),
  reply: vi.fn<(id: string, body: NewReplyBody) => Promise<WishReply>>(),
};
const create = (target: KeyValueStore = store) =>
  new DailyWish(target, api, KEY, THREE_HOURS_MS, () => now);

beforeEach(() => {
  data = new Map();
  store = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
  now = new Date(2026, 11, 12, 10, 0, 0);
  api.fetchRandom.mockReset().mockResolvedValue(wish);
  api.report.mockReset().mockResolvedValue();
  api.reply
    .mockReset()
    .mockImplementation(async (_id, body) => ({ id: 'r1', content: body.content, createdAt: 1 }));
});

describe('DailyWish (3-hour cooldown)', () => {
  it('fetches once per 3 hours, across reloads and double clicks', async () => {
    const daily = create();
    await Promise.all([daily.open(), daily.open()]);
    now = new Date(2026, 11, 12, 12, 59, 59);
    expect(await create().open()).toEqual({ kind: 'wish', wish });
    expect(create().isExpired()).toBe(false);
    expect(api.fetchRandom).toHaveBeenCalledTimes(1);

    now = new Date(2026, 11, 12, 13, 0, 0);
    expect(create().isExpired()).toBe(true);
    await create().open();
    expect(api.fetchRandom).toHaveBeenCalledTimes(2);
  });

  it('hides a reported wish until the 3-hour window ends', async () => {
    const daily = create();
    await daily.open();
    await daily.report(wish);
    expect(api.report).toHaveBeenCalledWith('w1');
    expect(await create().open()).toEqual({ kind: 'reported' });
    expect(api.fetchRandom).toHaveBeenCalledTimes(1);

    now = new Date(2026, 11, 12, 13, 0, 0);
    expect((await create().open()).kind).toBe('wish');
  });

  it('does not use up the next window when reporting after 3 hours', async () => {
    const daily = create();
    await daily.open();
    now = new Date(2026, 11, 12, 13, 1, 0);
    await daily.report(wish);
    expect((await create().open()).kind).toBe('wish');
  });

  it('keeps the wish when reporting fails', async () => {
    const daily = create();
    await daily.open();
    api.report.mockRejectedValue(new Error('offline'));
    await expect(daily.report(wish)).rejects.toThrow('offline');
    expect((await daily.open()).kind).toBe('wish');
  });

  it('does not cache an empty pool or an error', async () => {
    const daily = create();
    api.fetchRandom.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('offline'));
    expect(await daily.open()).toEqual({ kind: 'empty' });
    await expect(daily.open()).rejects.toThrow('offline');
    expect((await daily.open()).kind).toBe('wish');
  });

  it('saves a reply for the current 3-hour window across reloads', async () => {
    const daily = create();
    await daily.open();
    expect(await daily.reply(wish, 'Cảm ơn nhiều!')).toBe('Cảm ơn nhiều!');
    expect(api.reply).toHaveBeenCalledWith('w1', { content: 'Cảm ơn nhiều!' });
    expect(await create().open()).toEqual({ kind: 'wish', wish, reply: 'Cảm ơn nhiều!' });

    now = new Date(2026, 11, 12, 13, 0, 0);
    expect(await create().open()).toEqual({ kind: 'wish', wish });
  });

  it('does not use up the next window when replying after 3 hours', async () => {
    const daily = create();
    await daily.open();
    now = new Date(2026, 11, 12, 13, 1, 0);
    await daily.reply(wish, 'Hồi âm muộn');
    expect(await create().open()).toEqual({ kind: 'wish', wish });
  });

  it('keeps the wish without a reply when replying fails', async () => {
    const daily = create();
    await daily.open();
    api.reply.mockRejectedValue(new Error('offline'));
    await expect(daily.reply(wish, 'Xin chào')).rejects.toThrow('offline');
    expect(await create().open()).toEqual({ kind: 'wish', wish });
  });

  it('hides the reply form and caches locally when the wish is no longer found', async () => {
    const daily = create();
    await daily.open();
    api.reply.mockRejectedValue(new ApiError('Không tìm thấy lời chúc này.', 'not_found'));
    expect(await daily.reply(wish, 'cảm ơn bạn')).toBe('cảm ơn bạn');
    expect(await create().open()).toEqual({ kind: 'wish', wish, reply: 'cảm ơn bạn' });
  });

  it.each([
    '{oops',
    'null',
    '{"date":"2026-12-12"}',
    '{"receivedAt":1}',
    '{"receivedAt":1,"wish":{"id":1}}',
    `{"receivedAt":${Date.UTC(2026, 11, 12)},"wish":{"id":"w1","content":"hi","author":null},"reply":123}`,
  ])('ignores a corrupt or old cache: %s', async (raw) => {
    data.set(KEY, raw);
    expect((await create().open()).kind).toBe('wish');
    expect(api.fetchRandom).toHaveBeenCalledTimes(1);
  });

  it('keeps one wish per session when localStorage throws', async () => {
    const daily = create(
      createSafeStore(() => {
        throw new Error('SecurityError');
      }),
    );
    await daily.open();
    expect((await daily.open()).kind).toBe('wish');
    expect(api.fetchRandom).toHaveBeenCalledTimes(1);
  });
});
