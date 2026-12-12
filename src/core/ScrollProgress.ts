import { clamp } from '../utils/math';

/** Theo dõi vị trí cuộn trang (0..1) và làm mượt bằng damping mũ. */
export class ScrollProgress {
  private target = 0;
  private current = 0;

  constructor(
    private readonly damping: number,
    private readonly reducedMotion: boolean,
  ) {
    window.addEventListener('scroll', this.measure, { passive: true });
    window.addEventListener('resize', this.measure);
    this.measure();
    this.current = this.target;
  }

  /** Giá trị đã làm mượt trong 0..1. */
  get value(): number {
    return this.current;
  }

  update(delta: number): void {
    if (this.reducedMotion) {
      this.current = this.target;
      return;
    }
    const k = 1 - Math.exp(-this.damping * delta);
    this.current += (this.target - this.current) * k;
    if (Math.abs(this.target - this.current) < 1e-4) this.current = this.target;
  }

  dispose(): void {
    window.removeEventListener('scroll', this.measure);
    window.removeEventListener('resize', this.measure);
  }

  private readonly measure = (): void => {
    const range = document.documentElement.scrollHeight - window.innerHeight;
    this.target = range > 0 ? clamp(window.scrollY / range, 0, 1) : 0;
  };
}
