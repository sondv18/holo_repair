// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { quickPromise } from './promise.ts';

const at = (h: number, m = 0) => new Date(2026, 11, 20, h, m).getTime();
const hm = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

describe('hẹn trả nhanh', () => {
  it('trong ngày: 3 tiếng sau, muộn nhất 21:00', () => {
    expect(hm(quickPromise(at(9, 15), 0))).toBe('20 12:00');
    expect(hm(quickPromise(at(19, 0), 0))).toBe('20 21:00');
  });
  it('trong ngày sau 21:00 không hẹn giờ đã qua', () => {
    for (const t of [at(21, 0), at(21, 40), at(22, 10), at(23, 50)]) expect(quickPromise(t, 0)).toBeGreaterThan(t + 29 * 60_000);
    expect(hm(quickPromise(at(21, 40), 0))).toBe('20 23:00');
  });
  it('mai, 3 ngày: 17:00', () => {
    expect(hm(quickPromise(at(22, 0), 1))).toBe('21 17:00');
    expect(hm(quickPromise(at(8, 0), 3))).toBe('23 17:00');
  });
});
