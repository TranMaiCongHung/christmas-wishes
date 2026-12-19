import { codePointLength, WISH_LIMITS, type Wish } from '../../shared/wish';
import { ApiError } from '../api/wishApi';
import type { DailyWishState, WishLabels } from '../types';
import type { DailyWish } from '../wishes/dailyWish';
import { createButton, createElement } from './dom';
import { LetterSheet, type LetterGroup } from './LetterSheet';
import { WishField } from './WishField';

/** Nút phong thư và tờ thư hiển thị lời chúc trong ngày. */
export class ReceiveWish {
  private readonly button = createButton('wish-button', '');
  private readonly content = createElement('div', 'wish');
  private readonly status = createElement('p', 'letter__status');
  private readonly sheet: LetterSheet;
  private replyField: WishField | null = null;
  private replying = false;
  private loading = false;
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
    this.disposeReplyField();
    this.sheet.dispose();
    this.button.remove();
  }

  private readonly onOpen = (): void => {
    if (!this.loading && (!this.loaded || this.daily.isExpired())) {
      void this.load();
    }
  };

  private async load(): Promise<void> {
    this.loading = true;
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
    } finally {
      this.loading = false;
    }
  }

  private render(state: DailyWishState): void {
    if (state.kind === 'empty') this.show(this.labels.empty);
    else if (state.kind === 'reported') this.show(this.labels.reported);
    else this.renderWish(state.wish, state.reply);
  }

  private renderWish(wish: Wish, existingReply?: string): void {
    const text = createElement('p', 'wish__content', wish.content);
    const author = createElement('p', 'wish__author', `— ${wish.author ?? this.labels.anonymous}`);
    const actions = createElement('div', 'wish__actions');
    const report = createButton('letter__action letter__action--quiet', this.labels.report);
    report.addEventListener('click', () => void this.report(wish, report));

    const nodes: HTMLElement[] = [text, author];
    if (existingReply !== undefined) {
      const replyBox = createElement('div', 'wish__reply-sent');
      replyBox.append(
        createElement('p', 'wish__reply-sent-label', this.labels.replySentLabel),
        createElement('p', 'wish__reply-sent-text', existingReply),
      );
      nodes.push(replyBox);
    } else {
      const replyButton = createButton('letter__action letter__action--reply', this.labels.replyButton);
      replyButton.addEventListener('click', () => this.openReplyForm(wish, actions, replyButton));
      actions.appendChild(replyButton);
    }
    actions.appendChild(report);
    nodes.push(actions, createElement('p', 'wish__note', this.labels.cooldownNote));
    this.show('', ...nodes);
  }

  private openReplyForm(wish: Wish, actions: HTMLElement, replyButton: HTMLButtonElement): void {
    if (this.replyField) return;
    const field = new WishField({
      control: document.createElement('textarea'),
      id: 'wish-reply-content',
      label: this.labels.replyLabel,
      max: WISH_LIMITS.replyMax,
    });
    field.control.required = true;
    this.replyField = field;

    const form = createElement('form', 'wish__reply-form');
    form.noValidate = true;
    const replyStatus = createElement('p', 'letter__status');
    replyStatus.setAttribute('role', 'status');
    const controls = createElement('div', 'wish__reply-controls');
    const submit = createElement('button', 'letter__action letter__action--reply-send');
    submit.type = 'submit';
    submit.textContent = this.labels.replySubmit;
    const cancel = createButton('letter__action letter__action--quiet', this.labels.replyCancel);
    controls.append(submit, cancel);
    form.append(field.element, replyStatus, controls);

    replyButton.hidden = true;
    this.content.insertBefore(form, actions);
    field.control.focus();

    cancel.addEventListener('click', () => {
      if (this.replying) return;
      this.disposeReplyField();
      form.remove();
      replyButton.hidden = false;
      replyButton.focus();
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.submitReply(wish, field, replyStatus, submit, cancel);
    });
  }

  private async submitReply(
    wish: Wish,
    field: WishField,
    replyStatus: HTMLElement,
    submit: HTMLButtonElement,
    cancel: HTMLButtonElement,
  ): Promise<void> {
    if (this.replying) return;
    const content = field.value;
    if (!content) {
      replyStatus.textContent = this.labels.replyRequired;
      return;
    }
    if (codePointLength(content) > WISH_LIMITS.replyMax) {
      replyStatus.textContent = this.labels.replyTooLong;
      return;
    }
    this.replying = true;
    submit.setAttribute('aria-disabled', 'true');
    submit.textContent = this.labels.replySending;
    cancel.setAttribute('aria-disabled', 'true');
    field.control.readOnly = true;
    replyStatus.textContent = '';
    try {
      const saved = await this.daily.reply(wish, content);
      this.renderWish(wish, saved);
    } catch (error) {
      replyStatus.textContent = this.errorMessage(error);
      submit.removeAttribute('aria-disabled');
      submit.textContent = this.labels.replySubmit;
      cancel.removeAttribute('aria-disabled');
      field.control.readOnly = false;
    } finally {
      this.replying = false;
    }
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

  private disposeReplyField(): void {
    this.replyField?.dispose();
    this.replyField = null;
  }

  private show(status: string, ...nodes: HTMLElement[]): void {
    this.disposeReplyField();
    this.status.textContent = status;
    this.content.replaceChildren(...nodes);
    this.sheet.keepFocus();
  }

  private errorMessage(error: unknown): string {
    return error instanceof ApiError ? error.message : this.labels.networkError;
  }
}
