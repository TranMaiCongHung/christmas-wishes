import type { GreetingConfig } from '../types';
import { smoothstep } from '../utils/math';

/** Tiến trình cuộn mà từ đó rời màn đầu: ẩn gợi ý cuộn và phần giới thiệu. */
const HERO_END = 0.15;

function readParam(params: URLSearchParams, key: string, maxLength: number): string {
  return (params.get(key) ?? '').trim().slice(0, maxLength);
}

/**
 * Lời chúc hiện dần khi cuộn xuống, kèm nút gợi ý cuộn ở cuối màn hình.
 * Gắn class lên container: `is-past-hero` (ẩn giới thiệu, đếm ngược lên đỉnh) và
 * `is-scrolled` (hiện các nút lời chúc).
 */
export class Greeting {
  private readonly element: HTMLElement;
  private readonly hint: HTMLElement;

  constructor(
    private readonly container: HTMLElement,
    config: GreetingConfig,
  ) {
    const params = new URLSearchParams(window.location.search);
    const to = readParam(params, config.toParam, config.maxLength);
    const message = readParam(params, config.messageParam, config.maxLength);
    this.element = this.render(
      container,
      to ? config.toPrefix + to : config.defaultTitle,
      message || config.defaultMessage,
    );
    this.hint = this.createHint(container, config.scrollHint);
    this.setProgress(0);
  }

  /** t = tiến trình cuộn 0..1: điều khiển độ mờ/dịch của lời chúc và độ mờ của gợi ý cuộn. */
  setProgress(t: number): void {
    const show = smoothstep(0.45, 0.85, t);
    this.element.style.opacity = String(show);
    this.element.style.transform = `translateY(${(1 - show) * 16}px)`;
    this.hint.style.opacity = String(1 - smoothstep(0, HERO_END, t));
    // Ẩn hẳn khi đã cuộn để nút vô hình không còn bấm/focus được.
    this.hint.style.visibility = t < HERO_END ? 'visible' : 'hidden';
    this.container.classList.toggle('is-past-hero', t >= HERO_END);
    this.container.classList.toggle('is-scrolled', show > 0.3);
  }

  dispose(): void {
    this.element.remove();
    this.hint.remove();
    this.container.classList.remove('is-past-hero', 'is-scrolled');
  }

  /** Chỉ dùng textContent (không innerHTML) để tránh XSS từ query string. */
  private render(container: HTMLElement, title: string, message: string): HTMLElement {
    const root = document.createElement('div');
    root.className = 'greeting';
    root.appendChild(this.createLine('greeting__to', title));
    root.appendChild(this.createLine('greeting__msg', message));
    container.appendChild(root);
    return root;
  }

  private createHint(container: HTMLElement, text: string): HTMLElement {
    const hint = document.createElement('div');
    hint.className = 'scroll-hint';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scroll-hint__button';
    const mouse = document.createElement('span');
    mouse.className = 'scroll-hint__mouse';
    mouse.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'scroll-hint__label';
    label.textContent = text;
    button.append(mouse, label);
    button.addEventListener('click', this.scrollToEnd);
    hint.appendChild(button);
    container.appendChild(hint);
    return hint;
  }

  private readonly scrollToEnd = (): void => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  };

  private createLine(className: string, text: string): HTMLElement {
    const line = document.createElement('p');
    line.className = className;
    line.textContent = text;
    return line;
  }
}
