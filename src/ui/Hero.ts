import type { HeroContent } from '../types';
import { createElement } from './dom';

/** Tiêu đề và giới thiệu ở màn đầu; ẩn/hiện bằng CSS theo class `is-past-hero` trên container. */
export class Hero {
  private readonly root = createElement('header', 'hero');

  constructor(container: HTMLElement, content: HeroContent) {
    this.root.append(
      createElement('h1', 'hero__title', content.title),
      createElement('p', 'hero__description', content.description),
    );
    container.appendChild(this.root);
  }

  dispose(): void {
    this.root.remove();
  }
}
