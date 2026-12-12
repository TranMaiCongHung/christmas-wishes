import type { Wish } from '../../shared/wish';
import type { DailyWishState, KeyValueStore, WishApi } from '../types';

/** `wish: null` nghĩa là lời chúc ngày đó đã bị người dùng báo cáo. */
interface CacheEntry {
  readonly date: string;
  readonly wish: Wish | null;
}

/** Ngày theo lịch địa phương, dạng YYYY-MM-DD. */
export function localDateKey(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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
    if (typeof value?.date !== 'string') return null;
    return value.wish === null || isWish(value.wish) ? { date: value.date, wish: value.wish } : null;
  } catch {
    return null;
  }
}

/** Mỗi khách nhận đúng một lời chúc mỗi ngày địa phương. */
export class DailyWish {
  private pending: Promise<DailyWishState> | null = null;

  constructor(
    private readonly store: KeyValueStore,
    private readonly api: Pick<WishApi, 'fetchRandom' | 'report'>,
    private readonly storageKey: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  open(): Promise<DailyWishState> {
    const cached = this.today();
    if (cached) return Promise.resolve(cached);
    // Gộp các lần bấm liên tiếp vào một request.
    this.pending ??= this.fetchNew().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  async report(wish: Wish): Promise<void> {
    await this.api.report(wish.id);
    // Giữ ngày đã nhận: báo cáo sau nửa đêm không làm mất lượt của ngày mới.
    const entry = parseEntry(this.store.getItem(this.storageKey));
    const date = entry?.wish?.id === wish.id ? entry.date : localDateKey(this.now());
    this.save({ date, wish: null });
  }

  private today(): DailyWishState | null {
    const entry = parseEntry(this.store.getItem(this.storageKey));
    if (entry?.date !== localDateKey(this.now())) return null;
    return entry.wish ? { kind: 'wish', wish: entry.wish } : { kind: 'reported' };
  }

  private async fetchNew(): Promise<DailyWishState> {
    const date = localDateKey(this.now());
    const wish = await this.api.fetchRandom();
    // Tab khác có thể đã lưu trước trong lúc chờ: ưu tiên bản đó.
    const cached = this.today();
    if (cached) return cached;
    // Hộp thư trống thì không lưu, để lần sau còn thử lại.
    if (!wish) return { kind: 'empty' };
    this.save({ date, wish });
    return { kind: 'wish', wish };
  }

  private save(entry: CacheEntry): void {
    this.store.setItem(this.storageKey, JSON.stringify(entry));
  }
}
