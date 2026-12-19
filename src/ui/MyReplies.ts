import type { MyWishWithReplies } from '../../shared/wish';
import { ApiError } from '../api/wishApi';
import type { WishApi, WishLabels } from '../types';
import { createButton, createElement } from './dom';
import { LetterSheet, type LetterGroup } from './LetterSheet';

function formatReplyTime(ms: number): string {
  return new Date(ms).toLocaleString('vi-VN', {
    hour12: false,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sortWishes(wishes: readonly MyWishWithReplies[]): MyWishWithReplies[] {
  return [...wishes].sort((a, b) => {
    const aHas = a.replies.length > 0 ? 1 : 0;
    const bHas = b.replies.length > 0 ? 1 : 0;
    if (aHas !== bHas) return bHas - aHas;
    return b.createdAt - a.createdAt;
  });
}

/** Nút và tờ thư riêng hiển thị từng thư đã gửi dạng thẻ; bấm vào để xem chi tiết & hồi âm. */
export class MyReplies {
  private readonly button = createButton('wish-button', '');
  private readonly badge = createElement('span', 'wish-button__badge');
  private readonly inbox = createElement('div', 'wish-inbox');
  private readonly sheet: LetterSheet;
  private wishes: MyWishWithReplies[] = [];
  private selectedId: string | null = null;

  constructor(
    dock: HTMLElement,
    host: HTMLElement,
    group: LetterGroup,
    private readonly api: Pick<WishApi, 'fetchMine'>,
    private readonly labels: WishLabels,
  ) {
    this.badge.hidden = true;
    this.badge.setAttribute('aria-hidden', 'true');
    this.button.append(createElement('span', 'wish-button__text', labels.inboxButton), this.badge);
    dock.appendChild(this.button);

    this.sheet = new LetterSheet({
      host,
      group,
      toggle: this.button,
      id: 'my-replies',
      title: labels.inboxTitle,
      salutation: labels.inboxSalutation,
      closeLabel: labels.close,
      onOpen: this.onOpen,
    });
    this.sheet.body.appendChild(this.inbox);

    void this.refreshBadge();
  }

  refresh(): void {
    void this.refreshBadge();
  }

  dispose(): void {
    this.sheet.dispose();
    this.button.remove();
  }

  private readonly onOpen = (): void => {
    this.selectedId = null;
    void this.load();
  };

  private updateBadge(wishes: readonly MyWishWithReplies[]): void {
    const total = wishes.reduce((sum, item) => sum + item.replies.length, 0);
    this.badge.textContent = String(total);
    this.badge.hidden = total === 0;
  }

  private async refreshBadge(): Promise<void> {
    try {
      const wishes = await this.api.fetchMine();
      this.updateBadge(wishes);
    } catch {
      // Im lặng khi offline hoặc chạy vite không có API.
    }
  }

  private async load(): Promise<void> {
    this.inbox.replaceChildren(createElement('p', 'letter__status', this.labels.inboxLoading));
    try {
      const fetched = await this.api.fetchMine();
      this.wishes = sortWishes(fetched);
      this.updateBadge(this.wishes);
      if (this.selectedId && !this.wishes.some((item) => item.id === this.selectedId)) {
        this.selectedId = null;
      }
      this.renderCurrent();
    } catch (error) {
      const retry = createButton('letter__action', this.labels.retry);
      retry.addEventListener('click', () => void this.load());
      this.inbox.replaceChildren(
        createElement('p', 'letter__status', error instanceof ApiError ? error.message : this.labels.networkError),
        retry,
      );
    }
    this.sheet.keepFocus();
  }

  private renderCurrent(): void {
    const selected = this.selectedId ? this.wishes.find((item) => item.id === this.selectedId) : undefined;
    if (selected) this.renderDetail(selected);
    else this.renderList();
  }

  private renderList(): void {
    if (this.wishes.length === 0) {
      this.inbox.replaceChildren(createElement('p', 'wish-inbox__empty', this.labels.inboxEmpty));
      return;
    }

    const summary = createElement(
      'p',
      'wish-inbox__summary',
      `Đã gửi ${this.wishes.length} thư — bấm vào từng thư để xem chi tiết`,
    );
    const list = createElement('div', 'wish-inbox__list');

    for (const wish of this.wishes) {
      const hasReply = wish.replies.length > 0;
      const card = createButton(
        hasReply ? 'wish-inbox__card wish-inbox__card--has-reply' : 'wish-inbox__card',
        '',
      );
      const preview = createElement('span', 'wish-inbox__card-preview', wish.content);
      const footer = createElement('span', 'wish-inbox__card-footer');
      const time = createElement('span', 'wish-inbox__card-time', formatReplyTime(wish.createdAt));
      const badge = createElement(
        'span',
        hasReply ? 'wish-inbox__card-badge' : 'wish-inbox__card-badge wish-inbox__card-badge--empty',
        hasReply ? `${wish.replies.length} hồi âm ›` : 'Chưa có hồi âm ›',
      );
      footer.append(time, badge);
      card.append(preview, footer);
      card.addEventListener('click', () => {
        this.selectedId = wish.id;
        this.renderCurrent();
        this.sheet.keepFocus();
      });
      list.appendChild(card);
    }

    this.inbox.replaceChildren(summary, list);
  }

  private renderDetail(wish: MyWishWithReplies): void {
    const back = createButton('letter__action letter__action--quiet wish-inbox__back', '← Danh sách thư');
    back.addEventListener('click', () => {
      this.selectedId = null;
      this.renderCurrent();
      this.sheet.keepFocus();
    });

    const card = createElement('article', 'wish-inbox__item');
    const wishText = createElement('p', 'wish-inbox__wish', wish.content);
    const wishMeta = createElement(
      'p',
      'wish-inbox__meta',
      `${wish.author ? `— ${wish.author} · ` : ''}${formatReplyTime(wish.createdAt)}`,
    );
    card.append(wishText, wishMeta);

    if (wish.replies.length === 0) {
      card.append(createElement('p', 'wish-inbox__none', this.labels.inboxNoReplies));
    } else {
      for (const reply of wish.replies) {
        const replyBox = createElement('div', 'wish-inbox__reply');
        replyBox.append(
          createElement(
            'p',
            'wish-inbox__reply-meta',
            `${this.labels.inboxReplyPrefix} · ${formatReplyTime(reply.createdAt)}`,
          ),
          createElement('p', 'wish-inbox__reply-text', reply.content),
        );
        card.append(replyBox);
      }
    }

    this.inbox.replaceChildren(back, card);
  }
}
