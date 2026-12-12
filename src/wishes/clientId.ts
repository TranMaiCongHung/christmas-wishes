import { CLIENT_ID_PATTERN } from '../../shared/wish';
import type { KeyValueStore } from '../types';

/** UUID v4; randomUUID chỉ có trong secure context nên cần bản dự phòng (vd. mở qua IP trong LAN). */
function createUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getClientId(store: KeyValueStore, key: string): string {
  const saved = store.getItem(key);
  if (saved && CLIENT_ID_PATTERN.test(saved)) return saved;
  const created = createUuid();
  store.setItem(key, created);
  return created;
}
