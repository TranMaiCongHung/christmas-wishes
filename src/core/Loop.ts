import { clamp } from '../utils/math';

export class Loop {
  private frameId = 0;
  private lastTime = 0;
  private running = false;

  constructor(
    private readonly callback: (delta: number) => void,
    private readonly maxDelta: number,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    // Giới hạn delta để tránh nhảy cảnh sau khi chuyển tab.
    const delta = clamp((now - this.lastTime) / 1000, 0, this.maxDelta);
    this.lastTime = now;
    this.callback(delta);
    this.frameId = requestAnimationFrame(this.tick);
  };
}
