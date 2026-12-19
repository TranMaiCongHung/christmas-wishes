import { createWishApi } from '../api/wishApi';
import { COUNTDOWN_LABELS, STATS_LABELS, WISH_CONFIG, WISH_LABELS } from '../config/constants';
import { getClientId } from '../wishes/clientId';
import { DailyWish } from '../wishes/dailyWish';
import { createSafeStore } from '../wishes/storage';
import { Countdown } from './Countdown';
import { createElement } from './dom';
import { LetterGroup } from './LetterSheet';
import { MyReplies } from './MyReplies';
import { ReceiveWish } from './ReceiveWish';
import { SendWish } from './SendWish';
import { Stats } from './Stats';

/** Cụm đếm ngược + nhận/gửi lời chúc + bảng số liệu; độc lập với cảnh 3D nên lỗi API không ảnh hưởng cây. */
export function createWishPanel(container: HTMLElement): { dispose: () => void } {
  const store = createSafeStore(() => window.localStorage);
  const api = createWishApi(getClientId(store, WISH_CONFIG.clientIdStorageKey), WISH_LABELS.networkError);
  const daily = new DailyWish(store, api, WISH_CONFIG.dailyStorageKey, WISH_CONFIG.wishCooldownMs);

  const hud = createElement('div', 'hud');
  container.appendChild(hud);
  const countdown = new Countdown(hud, COUNTDOWN_LABELS);
  // Cột bên phải: hai nút ở trên, tờ thư mở ngay bên dưới.
  const column = createElement('div', 'wish-column');
  const actions = createElement('div', 'wish-actions');
  column.appendChild(actions);
  hud.appendChild(column);
  const stats = new Stats(container, api, STATS_LABELS, WISH_CONFIG.statsIntervalMs);
  const group = new LetterGroup(container);
  const refreshStats = (): void => stats.refresh();
  const receive = new ReceiveWish(actions, column, group, daily, WISH_LABELS, refreshStats);
  const replies = new MyReplies(actions, column, group, api, WISH_LABELS);
  const send = new SendWish(
    actions,
    column,
    group,
    api,
    WISH_LABELS,
    import.meta.env.VITE_TURNSTILE_SITE_KEY,
    () => {
      refreshStats();
      replies.refresh();
    },
  );

  return {
    dispose(): void {
      send.dispose();
      replies.dispose();
      receive.dispose();
      group.dispose();
      stats.dispose();
      countdown.dispose();
      hud.remove();
    },
  };
}
