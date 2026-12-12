import { describe, expect, it } from 'vitest';
import { getCountdown } from '../../src/utils/countdown';

// Dùng constructor giờ địa phương nên kết quả không phụ thuộc múi giờ của máy chạy test.
const at = (year: number, month: number, day: number, h = 0, m = 0, s = 0, ms = 0) =>
  getCountdown(new Date(year, month - 1, day, h, m, s, ms));

describe('getCountdown', () => {
  it('counts down to 25 December', () => {
    expect(at(2026, 12, 12, 0, 0, 0)).toMatchObject({ kind: 'counting', days: 13, hours: 0, seconds: 0 });
    expect(at(2026, 12, 23, 22, 58, 57)).toEqual({
      kind: 'counting',
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 3,
    });
  });

  it('switches exactly at midnight', () => {
    expect(at(2026, 12, 24, 23, 59, 59, 500)).toEqual({
      kind: 'counting',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 1,
    });
    expect(at(2026, 12, 25, 0, 0, 0)).toEqual({ kind: 'christmas' });
    expect(at(2026, 12, 26, 23, 59, 59)).toEqual({ kind: 'christmas' });
  });

  it('counts to next year from 27 December', () => {
    expect(at(2026, 12, 27, 0, 0, 0)).toMatchObject({ kind: 'counting', days: 363 });
    expect(at(2027, 12, 31, 0, 0, 0)).toMatchObject({ kind: 'counting', days: 360 });
    expect(at(2027, 1, 1, 0, 0, 0)).toMatchObject({ kind: 'counting', days: 358 });
  });
});
