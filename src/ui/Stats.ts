import type { SiteStats } from '../../shared/stats';
import type { StatsLabels, WishApi } from '../types';
import { createElement } from './dom';

const NUMBER_FORMAT = 'vi-VN';

/**
 * Bảng số liệu ở góc trái dưới: số người đang ở trang và hai bộ đếm lời chúc.
 * Gửi heartbeat khi khởi động rồi định kỳ; tạm dừng khi tab bị ẩn. Chưa lần nào thành công thì bảng ẩn.
 */
export class Stats {
  private readonly root = createElement('aside', 'stats');
  private readonly rows: Record<keyof SiteStats, HTMLElement>;
  private timer = 0;
  private busy = false;
  private queued = false;
  private disposed = false;

  constructor(
    container: HTMLElement,
    private readonly api: Pick<WishApi, 'heartbeat'>,
    private readonly labels: StatsLabels,
    private readonly intervalMs: number,
  ) {
    this.root.setAttribute('aria-label', labels.ariaLabel);
    this.root.hidden = true;
    const dot = createElement('span', 'stats__dot');
    dot.setAttribute('aria-hidden', 'true');
    this.rows = {
      online: createElement('span', 'stats__text'),
      wishes: createElement('span', 'stats__text'),
      delivered: createElement('span', 'stats__text'),
    };
    const onlineRow = createElement('p', 'stats__row');
    onlineRow.append(dot, this.rows.online);
    const wishesRow = createElement('p', 'stats__row');
    wishesRow.appendChild(this.rows.wishes);
    const deliveredRow = createElement('p', 'stats__row');
    deliveredRow.appendChild(this.rows.delivered);
    this.root.append(onlineRow, wishesRow, deliveredRow);
    container.appendChild(this.root);
    document.addEventListener('visibilitychange', this.onVisibility);
    if (!document.hidden) this.refresh();
  }

  /** Gửi heartbeat ngay (vd. sau khi gửi hoặc mở thư) rồi tính lại chu kỳ. */
  refresh(): void {
    if (!document.hidden) void this.beat();
  }

  dispose(): void {
    this.disposed = true;
    window.clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.root.remove();
  }

  private readonly onVisibility = (): void => {
    if (document.hidden) window.clearTimeout(this.timer);
    else this.refresh();
  };

  private async beat(): Promise<void> {
    if (this.busy) {
      this.queued = true;
      return;
    }
    this.busy = true;
    window.clearTimeout(this.timer);
    try {
      const stats = await this.api.heartbeat();
      if (!this.disposed) this.render(stats);
    } catch {
      // Giữ số cũ (hoặc giữ ẩn nếu chưa lần nào thành công).
    } finally {
      this.busy = false;
      if (!this.disposed) {
        if (this.queued) {
          this.queued = false;
          void this.beat();
        } else {
          this.schedule();
        }
      }
    }
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    if (!document.hidden) this.timer = window.setTimeout(() => void this.beat(), this.intervalMs);
  }

  private render(stats: SiteStats): void {
    this.fill(this.rows.online, this.labels.online, stats.online);
    this.fill(this.rows.wishes, this.labels.wishes, stats.wishes);
    this.fill(this.rows.delivered, this.labels.delivered, stats.delivered);
    this.root.hidden = false;
  }

  /** Thay `{n}` bằng số in đậm; chỉ dùng textContent. */
  private fill(row: HTMLElement, template: string, value: number): void {
    const [before, after = ''] = template.split('{n}');
    row.replaceChildren(
      before,
      createElement('strong', 'stats__value', value.toLocaleString(NUMBER_FORMAT)),
      after,
    );
  }
}
