import type { KeyValueStore } from '../types';

/**
 * localStorage có thể ném lỗi ngay khi truy cập (chặn cookie, chế độ riêng tư, hết dung lượng).
 * Bản bọc này không bao giờ ném và giữ bản sao trong bộ nhớ để phiên hiện tại vẫn nhất quán.
 */
export function createSafeStore(resolve: () => KeyValueStore): KeyValueStore {
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      try {
        return resolve().getItem(key) ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    setItem(key, value) {
      memory.set(key, value);
      try {
        resolve().setItem(key, value);
      } catch {
        // Đã có bản trong bộ nhớ.
      }
    },
  };
}
