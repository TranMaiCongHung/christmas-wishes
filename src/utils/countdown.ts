import type { CountdownState } from '../types';

const MS_PER_SECOND = 1000;
const DECEMBER = 11;

/**
 * Trạng thái đếm ngược theo giờ địa phương: 25-26/12 là Giáng sinh,
 * các ngày khác đếm tới 00:00 ngày 25/12 gần nhất phía trước.
 */
export function getCountdown(now: Date): CountdownState {
  const month = now.getMonth();
  const day = now.getDate();
  if (month === DECEMBER && (day === 25 || day === 26)) return { kind: 'christmas' };

  const year = month === DECEMBER && day > 26 ? now.getFullYear() + 1 : now.getFullYear();
  const target = new Date(year, DECEMBER, 25);
  // Làm tròn lên: chỉ về 00:00:00 đúng lúc bước sang ngày 25.
  const total = Math.ceil((target.getTime() - now.getTime()) / MS_PER_SECOND);
  return {
    kind: 'counting',
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}
