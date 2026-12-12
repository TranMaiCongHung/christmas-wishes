import { WISH_CONFIG } from '../config/constants';

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Chỉ được tạo khi có VITE_TURNSTILE_SITE_KEY; script Cloudflare chỉ tải ở lần mount đầu. */
export class Turnstile {
  private widgetId: string | null = null;
  private script: HTMLScriptElement | null = null;
  private currentToken = '';

  constructor(
    private readonly container: HTMLElement,
    private readonly siteKey: string,
    private readonly onError: () => void,
  ) {}

  get token(): string {
    return this.currentToken;
  }

  mount(): void {
    if (this.widgetId !== null) return;
    if (window.turnstile) this.renderWidget();
    else if (!this.script) this.loadScript();
  }

  /** Token chỉ dùng được một lần nên phải làm mới sau mỗi lần gửi. */
  reset(): void {
    this.currentToken = '';
    if (this.widgetId !== null) window.turnstile?.reset(this.widgetId);
  }

  dispose(): void {
    if (this.widgetId !== null) window.turnstile?.remove(this.widgetId);
    this.widgetId = null;
    this.script?.remove();
  }

  private loadScript(): void {
    const script = document.createElement('script');
    script.src = WISH_CONFIG.turnstileScriptUrl;
    script.async = true;
    script.addEventListener('load', () => this.renderWidget());
    script.addEventListener('error', () => {
      // Gỡ ra để lần mở sau thử tải lại.
      script.remove();
      this.script = null;
      this.onError();
    });
    this.script = script;
    document.head.appendChild(script);
  }

  private renderWidget(): void {
    if (this.widgetId !== null || !window.turnstile) return;
    const flexible = this.container.clientWidth >= WISH_CONFIG.turnstileFlexibleMinWidth;
    const clear = (): void => {
      this.currentToken = '';
    };
    this.widgetId = window.turnstile.render(this.container, {
      sitekey: this.siteKey,
      theme: 'dark',
      size: flexible ? 'flexible' : 'compact',
      callback: (token: string) => {
        this.currentToken = token;
      },
      'expired-callback': clear,
      'error-callback': clear,
    });
  }
}
