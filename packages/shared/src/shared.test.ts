// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { countWords, jobDue, movingAverageCost, normalizeSearch, roleCan, splitDiscount, translate } from './index.ts';

describe('shared', () => {
  it('chuẩn hóa tìm kiếm và đếm chữ tiếng Việt', () => {
    expect(normalizeSearch('  Đường  Phố Hà Nội ')).toBe('duong pho ha noi');
    expect(countWords('Thay màn hình, pin zin')).toBe(5);
  });

  it('quyền theo vai trò (đặc tả mục 9)', () => {
    expect(roleCan('owner', 'settings.manage')).toBe(true);
    expect(roleCan('manager', 'job.cancel')).toBe(true);
    expect(roleCan('manager', 'settings.manage')).toBe(false);
    expect(roleCan('cashier', 'job.create')).toBe(true);
    expect(roleCan('cashier', 'job.work')).toBe(false);
    expect(roleCan('tech', 'job.deliver')).toBe(false);
    expect(roleCan('tech', 'part.issue')).toBe(true);
    expect(roleCan('storekeeper', 'stock.manage')).toBe(true);
    expect(roleCan('storekeeper', 'job.passcode')).toBe(false);
  });

  it('BR-10 BR-16 tiền phải trả; BR-13 giá vốn bình quân; chia giảm giá khớp từng đồng', () => {
    expect(jobDue(0, 0, 50000)).toBe(50000);
    expect(jobDue(500000, 20000, 50000)).toBe(480000);
    expect(movingAverageCost(10, 100000, 10, 120000)).toBe(110000);
    expect(movingAverageCost(0, 0, 5, 90000)).toBe(90000);
    const s = splitDiscount([100000, 50000, 1], 10001);
    expect(s.reduce((a, b) => a + b, 0)).toBe(10001);
  });

  it('dịch câu có tham số', () => {
    expect(translate('vi', 'Xin chào {name}', { name: 'An' })).toBe('Xin chào An');
  });
});
