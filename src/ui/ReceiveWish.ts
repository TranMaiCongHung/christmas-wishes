import type { Wish } from '../../shared/wish';
import { ApiError } from '../api/wishApi';
import type { DailyWishState, WishLabels } from '../types';
import type { DailyWish } from '../wishes/dailyWish';
import { createButton, createElement } from './dom';
import { LetterSheet, type LetterGroup } from './LetterSheet';

/** Nút phong thư và tờ thư hiển thị lời chúc trong ngày. */
export class ReceiveWish {
  private readonly button = createButton('wish-button', '');
  private readonly content = createElement('div', 'wish');
  private readonly status = createElement('p', 'letter__status');
  private readonly sheet: LetterSheet;
  private loaded = false;
  private notified = false;

  constructor(
    dock: HTMLElement,
    host: HTMLElement,
    group: LetterGroup,
    private readonly daily: DailyWish,
    private readonly labels: WishLabels,
    private readonly onDelivered?: () => void,
  ) {
    const icon = createElement('span', 'wish-button__icon', '✉');
    icon.setAttribute('aria-hidden', 'true');
    this.button.append(icon, createElement('span', 'wish-button__text', labels.receiveButton));
    dock.appendChild(this.button);
    this.sheet = new LetterSheet({
      host,
      group,
      toggle: this.button,
      id: 'receive-wish',
      title: labels.receiveTitle,
      salutation: labels.receiveSalutation,
      closeLabel: labels.close,
      onOpen: this.onOpen,
    });
    this.status.setAttribute('role', 'status');
    this.sheet.body.append(this.status, this.content);
  }

  dispose(): void {
    this.sheet.dispose();
    this.button.remove();
  }

  private readonly onOpen = (): void => {
    if (!this.loaded) void this.load();
  };

  private async load(): Promise<void> {
    this.show(this.labels.loading);
    try {
      const state = await this.daily.open();
      this.loaded = true;
      this.render(state);
      // Lần đầu lời chúc được mở thì số liệu "đã mở" thay đổi.
      if (state.kind === 'wish' && !this.notified) {
        this.notified = true;
        this.onDelivered?.();
      }
    } catch (error) {
      const retry = createButton('letter__action', this.labels.retry);
      retry.addEventListener('click', () => void this.load());
      this.show(this.errorMessage(error), retry);
    }
  }

  private render(state: DailyWishState): void {
    if (state.kind === 'empty') this.show(this.labels.empty);
    else if (state.kind === 'reported') this.show(this.labels.reported);
    else this.renderWish(state.wish);
  }

  private renderWish(wish: Wish): void {
    const text = createElement('p', 'wish__content', wish.content);
    const author = createElement('p', 'wish__author', `— ${wish.author ?? this.labels.anonymous}`);
    const report = createButton('letter__action letter__action--quiet', this.labels.report);
    report.addEventListener('click', () => void this.report(wish, report));
    this.show('', text, author, report);
  }

  private async report(wish: Wish, button: HTMLButtonElement): Promise<void> {
    if (button.getAttribute('aria-disabled') === 'true') return;
    // aria-disabled thay vì disabled để nút không mất focus giữa chừng.
    button.setAttribute('aria-disabled', 'true');
    button.textContent = this.labels.reporting;
    this.status.textContent = '';
    try {
      await this.daily.report(wish);
      this.show(this.labels.reported);
    } catch (error) {
      button.removeAttribute('aria-disabled');
      button.textContent = this.labels.report;
      this.status.textContent = this.errorMessage(error);
    }
  }

  private show(status: string, ...nodes: HTMLElement[]): void {
    this.status.textContent = status;
    this.content.replaceChildren(...nodes);
    this.sheet.keepFocus();
  }

  private errorMessage(error: unknown): string {
    return error instanceof ApiError ? error.message : this.labels.networkError;
  }
}
