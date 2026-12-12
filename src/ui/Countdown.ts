import type { CountdownLabels } from '../types';
import { getCountdown } from '../utils/countdown';
import { createElement } from './dom';

/** Đồng hồ đếm ngược. role="timer" mặc định không đọc thông báo mỗi giây. */
export class Countdown {
  private readonly root = createElement('div', 'countdown');
  private readonly heading = createElement('p', 'countdown__heading');
  private readonly units = createElement('p', 'countdown__units');
  private readonly values: HTMLElement[] = [];
  private timer = 0;

  constructor(
    container: HTMLElement,
    private readonly labels: CountdownLabels,
  ) {
    this.root.setAttribute('role', 'timer');
    this.root.setAttribute('aria-label', labels.ariaLabel);
    for (const label of [labels.days, labels.hours, labels.minutes, labels.seconds]) {
      const value = createElement('span', 'countdown__value');
      const unit = createElement('span', 'countdown__unit');
      unit.append(value, createElement('span', 'countdown__label', label));
      this.values.push(value);
      this.units.appendChild(unit);
    }
    this.root.append(this.heading, this.units);
    container.appendChild(this.root);
    this.tick();
  }

  dispose(): void {
    window.clearTimeout(this.timer);
    this.root.remove();
  }

  private readonly tick = (): void => {
    const state = getCountdown(new Date());
    const christmas = state.kind === 'christmas';
    this.heading.textContent = christmas ? this.labels.christmas : this.labels.heading;
    this.root.classList.toggle('countdown--christmas', christmas);
    this.units.hidden = christmas;
    if (state.kind === 'counting') {
      [state.days, state.hours, state.minutes, state.seconds].forEach((value, index) => {
        this.values[index].textContent = String(value).padStart(2, '0');
      });
    }
    // Canh theo đầu giây kế tiếp để không bị trôi.
    this.timer = window.setTimeout(this.tick, 1000 - (Date.now() % 1000));
  };
}
