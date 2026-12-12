import { codePointLength, WISH_LIMITS } from '../../shared/wish';
import { ApiError } from '../api/wishApi';
import type { WishApi, WishLabels } from '../types';
import { createButton, createElement } from './dom';
import { LetterSheet, type LetterGroup } from './LetterSheet';
import { Turnstile } from './Turnstile';
import { WishField } from './WishField';

/** Nút và tờ thư gửi lời chúc; nội dung đã gõ được giữ lại cho tới khi gửi thành công. */
export class SendWish {
  private readonly button: HTMLButtonElement;
  private readonly form = createElement('form', 'wish-form');
  private readonly submit = createElement('button', 'letter__action letter__action--seal');
  private readonly status = createElement('p', 'letter__status');
  private readonly content: WishField;
  private readonly author: WishField;
  private readonly turnstile: Turnstile | null = null;
  private readonly sheet: LetterSheet;
  private sending = false;

  constructor(
    dock: HTMLElement,
    host: HTMLElement,
    group: LetterGroup,
    private readonly api: Pick<WishApi, 'send'>,
    private readonly labels: WishLabels,
    siteKey: string | undefined,
    private readonly onSent?: () => void,
  ) {
    this.button = createButton('wish-button', labels.sendButton);
    dock.appendChild(this.button);

    this.content = new WishField({
      control: document.createElement('textarea'),
      id: 'wish-content',
      label: labels.contentLabel,
      max: WISH_LIMITS.contentMax,
    });
    this.content.control.required = true;
    this.author = new WishField({
      control: document.createElement('input'),
      id: 'wish-author',
      label: labels.authorLabel,
      max: WISH_LIMITS.authorMax,
    });

    const verify = createElement('div', 'wish-form__verify');
    if (siteKey) {
      this.turnstile = new Turnstile(verify, siteKey, () => this.setStatus(labels.verifyUnavailable));
    }
    this.submit.type = 'submit';
    this.submit.textContent = labels.submit;
    this.status.setAttribute('role', 'status');
    this.form.noValidate = true;
    this.form.append(this.content.element, this.author.element, verify, this.status, this.submit);
    this.form.addEventListener('submit', this.onSubmit);

    this.sheet = new LetterSheet({
      host,
      group,
      toggle: this.button,
      id: 'send-wish',
      title: labels.sendTitle,
      salutation: labels.sendSalutation,
      closeLabel: labels.close,
      onOpen: this.onOpen,
    });
    this.sheet.body.appendChild(this.form);
  }

  dispose(): void {
    this.form.removeEventListener('submit', this.onSubmit);
    this.sheet.dispose();
    this.button.remove();
    this.turnstile?.dispose();
    this.content.dispose();
    this.author.dispose();
  }

  private readonly onOpen = (): void => {
    if (!this.sending) this.setStatus('');
    this.turnstile?.mount();
  };

  private readonly onSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    void this.send();
  };

  private async send(): Promise<void> {
    // Chặn gửi trùng (bấm nhiều lần hoặc Enter liên tiếp).
    if (this.sending) return;
    const content = this.content.value;
    const author = this.author.value;
    const problem = this.validate(content, author);
    if (problem) {
      this.setStatus(problem);
      return;
    }
    this.setSending(true);
    this.setStatus('');
    try {
      await this.api.send({ content, author, turnstileToken: this.turnstile?.token });
      this.content.clear();
      this.author.clear();
      this.setStatus(this.labels.sent);
      this.onSent?.();
    } catch (error) {
      this.setStatus(error instanceof ApiError ? error.message : this.labels.networkError);
    } finally {
      this.turnstile?.reset();
      this.setSending(false);
    }
  }

  private validate(content: string, author: string): string | null {
    if (!content) return this.labels.contentRequired;
    if (codePointLength(content) > WISH_LIMITS.contentMax) return this.labels.contentTooLong;
    if (codePointLength(author) > WISH_LIMITS.authorMax) return this.labels.authorTooLong;
    if (this.turnstile && !this.turnstile.token) return this.labels.verifyFirst;
    return null;
  }

  private setSending(sending: boolean): void {
    this.sending = sending;
    // aria-disabled thay vì disabled để nút không mất focus giữa chừng.
    this.submit.setAttribute('aria-disabled', String(sending));
    this.submit.textContent = sending ? this.labels.sending : this.labels.submit;
    // Khoá ô nhập để chữ gõ thêm không bị xoá khi gửi thành công.
    this.content.control.readOnly = sending;
    this.author.control.readOnly = sending;
  }

  private setStatus(message: string): void {
    this.status.textContent = message;
  }
}
