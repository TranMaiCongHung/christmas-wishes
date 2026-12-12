import { createButton, createElement } from './dom';

export interface LetterSheetParams {
  /** Nơi gắn tờ thư (cột bên phải, ngay dưới hai nút). */
  readonly host: HTMLElement;
  readonly group: LetterGroup;
  /** Nút bật/tắt tờ thư; được gắn aria-expanded và aria-controls. */
  readonly toggle: HTMLButtonElement;
  readonly id: string;
  readonly title: string;
  readonly salutation: string;
  readonly closeLabel: string;
  /** Gọi mỗi khi tờ thư vừa mở. */
  readonly onOpen?: () => void;
}

/** Chỉ một tờ thư mở tại một thời điểm; gắn class `has-letter` lên container khi có tờ đang mở. */
export class LetterGroup {
  private readonly sheets = new Set<LetterSheet>();

  constructor(private readonly container: HTMLElement) {}

  add(sheet: LetterSheet): void {
    this.sheets.add(sheet);
  }

  remove(sheet: LetterSheet): void {
    this.sheets.delete(sheet);
    this.sync();
  }

  closeOthers(except: LetterSheet): void {
    for (const sheet of this.sheets) if (sheet !== except) sheet.close();
  }

  sync(): void {
    this.container.classList.toggle(
      'has-letter',
      [...this.sheets].some((sheet) => sheet.isOpen),
    );
  }

  dispose(): void {
    this.sheets.clear();
    this.container.classList.remove('has-letter');
  }
}

/** Tờ thư nằm ngay trong trang (không phải hộp thoại): mở/đóng bằng nút, Esc để đóng và trả focus về nút. */
export class LetterSheet {
  readonly body = createElement('div', 'letter__body');
  private readonly element = createElement('section', 'letter');
  private readonly title: HTMLElement;
  private readonly postmark = createElement('span', 'letter__postmark');
  private readonly closeButton: HTMLButtonElement;
  private readonly toggle: HTMLButtonElement;

  constructor(private readonly params: LetterSheetParams) {
    this.toggle = params.toggle;
    this.element.id = params.id;
    this.element.hidden = true;

    this.title = createElement('h2', 'letter__title', params.title);
    this.title.id = `${params.id}-title`;
    this.title.tabIndex = -1;
    this.element.setAttribute('aria-labelledby', this.title.id);

    this.closeButton = createButton('letter__close', '×');
    this.closeButton.setAttribute('aria-label', params.closeLabel);

    // Tem thư và dấu bưu điện chỉ để trang trí.
    const stamp = createElement('div', 'letter__stamp');
    stamp.setAttribute('aria-hidden', 'true');
    stamp.append(createElement('span', 'letter__stamp-art', '🎄'), this.postmark);

    this.element.append(
      stamp,
      this.closeButton,
      this.title,
      createElement('p', 'letter__salutation', params.salutation),
      this.body,
    );

    this.toggle.setAttribute('aria-expanded', 'false');
    this.toggle.setAttribute('aria-controls', params.id);
    this.toggle.addEventListener('click', this.onToggle);
    this.closeButton.addEventListener('click', this.onClose);
    this.element.addEventListener('keydown', this.onKeydown);
    params.host.appendChild(this.element);
    params.group.add(this);
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.params.group.closeOthers(this);
    this.postmark.textContent = new Date().toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    this.element.hidden = false;
    this.toggle.setAttribute('aria-expanded', 'true');
    this.params.group.sync();
    this.title.focus({ preventScroll: true });
    this.params.onOpen?.();
  }

  close(): void {
    if (!this.isOpen) return;
    this.element.hidden = true;
    this.toggle.setAttribute('aria-expanded', 'false');
    this.params.group.sync();
  }

  /** Sau khi thay nội dung, nếu phần tử đang focus bị gỡ thì đưa focus về tiêu đề tờ thư. */
  keepFocus(): void {
    if (this.isOpen && document.activeElement === document.body) this.title.focus({ preventScroll: true });
  }

  dispose(): void {
    this.toggle.removeEventListener('click', this.onToggle);
    this.closeButton.removeEventListener('click', this.onClose);
    this.element.removeEventListener('keydown', this.onKeydown);
    this.toggle.removeAttribute('aria-expanded');
    this.toggle.removeAttribute('aria-controls');
    this.element.remove();
    this.params.group.remove(this);
  }

  private readonly onToggle = (): void => {
    if (this.isOpen) this.close();
    else this.open();
  };

  /** Đóng và trả focus về nút đã mở. */
  private closeAndRestore(): void {
    this.close();
    this.toggle.focus({ preventScroll: true });
  }

  private readonly onClose = (): void => {
    this.closeAndRestore();
  };

  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    this.closeAndRestore();
  };
}
