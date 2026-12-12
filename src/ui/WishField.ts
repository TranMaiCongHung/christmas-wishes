import { codePointLength, sanitizeText } from '../../shared/wish';
import type { WishFieldParams } from '../types';
import { createElement } from './dom';

/** Ô nhập có nhãn và bộ đếm ký tự, đếm giống hệt cách máy chủ đếm. */
export class WishField {
  readonly element = createElement('div', 'wish-field');
  readonly control: HTMLInputElement | HTMLTextAreaElement;
  private readonly counter = createElement('span', 'wish-field__counter');
  private readonly max: number;

  constructor({ control, id, label, max }: WishFieldParams) {
    this.control = control;
    this.max = max;
    const labelElement = createElement('label', 'wish-field__label', label);
    labelElement.htmlFor = id;
    control.id = id;
    control.className = 'wish-field__control';
    control.autocomplete = 'off';
    this.counter.id = `${id}-counter`;
    control.setAttribute('aria-describedby', this.counter.id);
    // Không đặt maxlength: thuộc tính đó đếm theo UTF-16, lệch với máy chủ khi có emoji.
    control.addEventListener('input', this.update);
    this.element.append(labelElement, control, this.counter);
    this.update();
  }

  get value(): string {
    return sanitizeText(this.control.value);
  }

  clear(): void {
    this.control.value = '';
    this.update();
  }

  dispose(): void {
    this.control.removeEventListener('input', this.update);
  }

  private readonly update = (): void => {
    const length = codePointLength(this.value);
    this.counter.textContent = `${length}/${this.max}`;
    this.counter.classList.toggle('wish-field__counter--over', length > this.max);
    this.control.setAttribute('aria-invalid', String(length > this.max));
  };
}
