import type { Wish } from '../../shared/wish';
import { ApiError } from '../api/wishApi';
import type { DailyWishState, KeyValueStore, WishApi } from '../types';

const DEFAULT_COOLDOWN_MS = 3 * 60 * 60 * 1000;

/** `wish: null` nghĩa là lời chúc của lượt đó đã bị người dùng báo cáo. */
interface CacheEntry {
  readonly receivedAt: number;
  readonly wish: Wish | null;
  readonly reply?: string;
}

function isWish(value: unknown): value is Wish {
  if (typeof value !== 'object' || value === null) return false;
  const { id, content, author } = value as Record<string, unknown>;
  return (
    typeof id === 'string' && typeof content === 'string' && (author === null || typeof author === 'string')
  );
}

function parseEntry(raw: string | null): CacheEntry | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<CacheEntry> | null;
    if (typeof value?.receivedAt !== 'number' || !Number.isFinite(value.receivedAt)) return null;
    if (value.reply !== undefined && typeof value.reply !== 'string') return null;
    if (value.wish === null) return { receivedAt: value.receivedAt, wish: null };
    if (!isWish(value.wish)) return null;
    return value.reply !== undefined
      ? { receivedAt: value.receivedAt, wish: value.wish, reply: value.reply }
      : { receivedAt: value.receivedAt, wish: value.wish };
  } catch {
    return null;
  }
}

/** Mỗi khách nhận một lời chúc mới sau mỗi khoảng chờ (mặc định 3 tiếng). */
export class DailyWish {
  private pending: Promise<DailyWishState> | null = null;

  constructor(
    private readonly store: KeyValueStore,
    private readonly api: Pick<WishApi, 'fetchRandom' | 'report' | 'reply'>,
    private readonly storageKey: string,
    private readonly cooldownMs: number = DEFAULT_COOLDOWN_MS,
    private readonly now: () => Date = () => new Date(),
  ) {}

  isExpired(): boolean {
    return this.current() === null;
  }

  open(): Promise<DailyWishState> {
    const cached = this.current();
    if (cached) return Promise.resolve(cached);
    // Gộp các lần bấm liên tiếp vào một request.
    this.pending ??= this.fetchNew().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  async report(wish: Wish): Promise<void> {
    await this.api.report(wish.id);
    // Giữ mốc nhận cũ: báo cáo sau khi hết lượt không làm mất lượt mới.
    const entry = parseEntry(this.store.getItem(this.storageKey));
    const receivedAt = entry?.wish?.id === wish.id ? entry.receivedAt : this.now().getTime();
    this.save({ receivedAt, wish: null });
  }

  async reply(wish: Wish, content: string): Promise<string> {
    let savedContent = content;
    try {
      const saved = await this.api.reply(wish.id, { content });
      savedContent = saved.content;
    } catch (error) {
      // Thư mẫu cũ hoặc thư vừa bị xoá/ẩn vẫn coi như đã hồi âm ở phía người nhận.
      if (!(error instanceof ApiError && error.code === 'not_found')) throw error;
    }
    // Giữ mốc nhận cũ: hồi âm sau khi hết lượt không làm mất lượt mới.
    const entry = parseEntry(this.store.getItem(this.storageKey));
    const receivedAt = entry?.wish?.id === wish.id ? entry.receivedAt : this.now().getTime();
    this.save({ receivedAt, wish, reply: savedContent });
    return savedContent;
  }

  private current(): DailyWishState | null {
    const entry = parseEntry(this.store.getItem(this.storageKey));
    if (!entry) return null;
    const elapsed = this.now().getTime() - entry.receivedAt;
    if (elapsed < 0 || elapsed >= this.cooldownMs) return null;
    if (!entry.wish) return { kind: 'reported' };
    return entry.reply !== undefined
      ? { kind: 'wish', wish: entry.wish, reply: entry.reply }
      : { kind: 'wish', wish: entry.wish };
  }

  private async fetchNew(): Promise<DailyWishState> {
    const receivedAt = this.now().getTime();
    const wish = await this.api.fetchRandom();
    // Tab khác có thể đã lưu trước trong lúc chờ: ưu tiên bản đó.
    const cached = this.current();
    if (cached) return cached;
    // Hộp thư trống thì không lưu, để lần sau còn thử lại.
    if (!wish) return { kind: 'empty' };
    this.save({ receivedAt, wish });
    return { kind: 'wish', wish };
  }

  private save(entry: CacheEntry): void {
    this.store.setItem(this.storageKey, JSON.stringify(entry));
  }
}
