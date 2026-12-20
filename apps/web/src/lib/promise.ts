// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Giờ hẹn trả nhanh ở màn Nhận máy. "Trong ngày" (days = 0): 3 tiếng sau, muộn nhất 21:00,
 * nhưng không bao giờ là giờ đã qua (nhận máy sau 21:00 thì hẹn tròn 1 tiếng sau).
 * Các nút "Mai", "3 ngày": 17:00 của ngày đó.
 */
export function quickPromise(nowMs: number, days: number): number {
  const d = new Date(nowMs);
  d.setDate(d.getDate() + days);
  if (days > 0) {
    d.setHours(17, 0, 0, 0);
    return d.getTime();
  }
  d.setHours(Math.min(d.getHours() + 3, 21), 0, 0, 0);
  if (d.getTime() <= nowMs) {
    d.setTime(nowMs);
    d.setHours(d.getHours() + 1, 0, 0, 0);
    if (d.getTime() - nowMs < 30 * 60_000) d.setHours(d.getHours() + 1);
  }
  return d.getTime();
}
