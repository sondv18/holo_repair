// SPDX-License-Identifier: GPL-3.0-or-later
// Bản tiếng Anh không còn chữ của khuôn tiệm tóc (HOLO Salon): Repair là tiệm sửa máy.
import { describe, expect, it } from 'vitest';
import { EN } from '../packages/shared/src/i18n/en.ts';

const SALON = /\b(barbers?|salons?|haircuts?|hair|stylists?|rotation|walk-ins?|clocks? (in|out)|tips?|voided?)\b/i;

describe('i18n ngành sửa chữa', () => {
  it('en.ts không còn chữ barber / salon / haircut', () => {
    const left = Object.entries(EN).filter(([k, v]) => SALON.test(v) || SALON.test(k));
    expect(left).toEqual([]);
  });
});
