import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Wish } from '../../shared/wish';
import type { KeyValueStore } from '../../src/types';
import { DailyWish } from '../../src/wishes/dailyWish';
import { createSafeStore } from '../../src/wishes/storage';

const KEY = 'daily';
const wish: Wish = { id: 'w1', content: 'Chúc vui', author: null };

let data: Map<string, string>;
let store: KeyValueStore;
let now: Date;
const api = {
  fetchRandom: vi.fn<() => Promise<Wish | null>>(),
  report: vi.fn<(id: string) => Promise<void>>(),
};
const create = (target: KeyValueStore = store) => new DailyWish(target, api, KEY, () => now);

beforeEach(() => {
  data = new Map();
  store = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
  now = new Date(2026, 11, 12, 10);
  api.fetchRandom.mockReset().mockResolvedValue(wish);
  api.report.mockReset().mockResolvedValue();
});

describe('DailyWish', () => {
  it('fetches once per local day, across reloads and double clicks', async () => {
    const daily = create();
    await Promise.all([daily.open(), daily.open()]);
    now = new Date(2026, 11, 12, 23, 59);
    expect(await create().open()).toEqual({ kind: 'wish', wish });
    expect(api.fetchRandom).toHaveBeenCalledTimes(1);
    now = new Date(2026, 11, 13, 0, 0);
    await create().open();
    expect(api.fetchRandom).toHaveBeenCalledTimes(2);
  });

  it('hides a reported wish until the next day', async () => {
    const daily = create();
    await daily.open();
    await daily.report(wish);
    expect(api.report).toHaveBeenCalledWith('w1');
    expect(await create().open()).toEqual({ kind: 'reported' });
    expect(api.fetchRandom).toHaveBeenCalledTimes(1);
    now = new Date(2026, 11, 13);
    expect((await create().open()).kind).toBe('wish');
  });

  it('does not use up the new day when reporting after midnight', async () => {
    const daily = create();
    await daily.open();
    now = new Date(2026, 11, 13, 0, 1);
    await daily.report(wish);
    expect((await daily.open()).kind).toBe('wish');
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

  it.each(['{oops', 'null', '{"date":"2026-12-12"}', '{"date":"2026-12-12","wish":{"id":1}}'])(
    'ignores a corrupt cache: %s',
    async (raw) => {
      data.set(KEY, raw);
      expect((await create().open()).kind).toBe('wish');
      expect(api.fetchRandom).toHaveBeenCalledTimes(1);
    },
  );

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
