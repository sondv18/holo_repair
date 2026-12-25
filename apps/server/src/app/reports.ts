// SPDX-License-Identifier: GPL-3.0-or-later
// Báo cáo theo khoảng ngày (ngày, tuần, tháng) và xuất Excel cho báo cáo, bảng tiền công.
import ExcelJS from 'exceljs';
import { JOB_STATUS_LABELS, PAY_METHODS, PAY_METHOD_LABELS, translate, type JobListItemDto, type Lang, type PayMethod, type ReportDto } from '@repair/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { requirePerm } from './perm.ts';
import { payroll } from './payroll.ts';
import { statusCounts } from './jobs.ts';
import { getShop, shopDateTime, shopDay } from './shop.ts';

export function report(ctx: AppContext, actor: Actor, from: string, to: string): ReportDto {
  requirePerm(actor, 'report.view');
  const q = (sql: string, ...p: (string | number)[]) => ctx.db.all<Row>(sql, ...p);
  const one = (sql: string, ...p: (string | number)[]) => ctx.db.get<Row>(sql, ...p)!;
  // Doanh thu ghi nhận ngày trả máy
  const done = "j.status = 'delivered' AND j.delivered_day >= ? AND j.delivered_day <= ?";
  const tot = one(
    `SELECT COUNT(*) AS n, COALESCE(SUM(j.due),0) AS revenue, COALESCE(SUM(j.discount),0) AS discount,
      COALESCE(SUM(CASE WHEN j.result = 'not_repaired' THEN 1 ELSE 0 END),0) AS not_repaired,
      COALESCE(SUM(CASE WHEN NOT EXISTS (SELECT 1 FROM job_lines l WHERE l.job_id = j.id AND l.state = 'approved') THEN j.due ELSE 0 END),0) AS fees
     FROM jobs j WHERE ${done}`,
    from,
    to,
  );
  const lines = one(
    `SELECT COALESCE(SUM(CASE WHEN l.kind = 'labor' THEN l.amount - l.discount_share ELSE 0 END),0) AS labor,
      COALESCE(SUM(CASE WHEN l.kind = 'part' THEN l.amount - l.discount_share ELSE 0 END),0) AS parts,
      COALESCE(SUM(l.cost),0) AS cost, COALESCE(SUM(l.commission),0) AS commission
     FROM job_lines l JOIN jobs j ON j.id = l.job_id WHERE ${done} AND l.state = 'approved'`,
    from,
    to,
  );
  const received = one('SELECT COUNT(*) AS n FROM jobs WHERE day >= ? AND day <= ?', from, to).n as number;
  const cancelled = one("SELECT COUNT(*) AS n FROM jobs WHERE status = 'cancelled' AND cancelled_at IS NOT NULL AND day >= ? AND day <= ?", from, to).n as number;
  const refunds = one("SELECT COALESCE(SUM(amount),0) AS s FROM job_payments WHERE kind = 'refund' AND day >= ? AND day <= ?", from, to).s as number;
  // Chỉ hoàn tiền lập SAU khi trả máy mới giảm lãi: tiền thừa và cọc trả lại khi hủy (không có client_key) chưa từng là doanh thu
  const lateRefunds = one(
    "SELECT COALESCE(SUM(p.amount),0) AS s FROM job_payments p JOIN jobs j ON j.id = p.job_id WHERE p.kind = 'refund' AND p.client_key IS NOT NULL AND j.status = 'delivered' AND p.created_at >= j.delivered_at AND p.day >= ? AND p.day <= ?",
    from,
    to,
  ).s as number;
  const byMethod = Object.fromEntries(PAY_METHODS.map((m) => [m, 0])) as Record<PayMethod, number>;
  for (const r of q("SELECT method, SUM(CASE WHEN kind = 'refund' THEN -amount ELSE amount END) AS s FROM job_payments WHERE day >= ? AND day <= ? GROUP BY method", from, to))
    byMethod[r.method as PayMethod] = r.s;
  const days = new Map<string, { day: string; received: number; delivered: number; revenue: number }>();
  const dayRow = (d: string) => days.get(d) ?? days.set(d, { day: d, received: 0, delivered: 0, revenue: 0 }).get(d)!;
  for (const r of q('SELECT day, COUNT(*) AS n FROM jobs WHERE day >= ? AND day <= ? GROUP BY day', from, to)) dayRow(r.day).received = r.n;
  for (const r of q(`SELECT j.delivered_day AS day, COUNT(*) AS n, SUM(j.due) AS rev FROM jobs j WHERE ${done} GROUP BY j.delivered_day`, from, to)) {
    dayRow(r.day).delivered = r.n;
    dayRow(r.day).revenue = r.rev;
  }
  const pay = payroll(ctx, actor, from, to);
  const hours = new Map(
    q(`SELECT j.tech_staff_id AS sid, AVG(j.ready_at - j.created_at) AS ms FROM jobs j WHERE ${done} AND j.ready_at IS NOT NULL AND j.tech_staff_id IS NOT NULL GROUP BY j.tech_staff_id`, from, to).map((r) => [
      r.sid as string,
      Math.round((r.ms as number) / 360_000) / 10,
    ]),
  );
  const byTech = pay.rows
    .filter((r) => r.jobs || r.revenue)
    .map((r) => ({ staffId: r.staffId, name: r.name, jobs: r.jobs, laborRevenue: r.revenue, commission: r.commission, avgHours: hours.get(r.staffId) ?? 0 }))
    .sort((a, b) => b.laborRevenue - a.laborRevenue);
  const avg = one(`SELECT AVG(j.ready_at - j.created_at) AS ms FROM jobs j WHERE ${done} AND j.ready_at IS NOT NULL`, from, to).ms as number | null;
  const ontime = one(
    `SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN j.ready_at <= j.promised_at THEN 1 ELSE 0 END),0) AS ok FROM jobs j WHERE ${done} AND j.promised_at IS NOT NULL AND j.ready_at IS NOT NULL`,
    from,
    to,
  );
  const warrantyJobs = one('SELECT COUNT(*) AS n FROM jobs WHERE warranty_of IS NOT NULL AND day >= ? AND day <= ?', from, to).n as number;
  const repeatByModel = q(
    `SELECT TRIM(o.brand || ' ' || o.model) AS model, COUNT(*) AS warranty FROM jobs w JOIN jobs o ON o.id = w.warranty_of
     WHERE w.day >= ? AND w.day <= ? GROUP BY TRIM(o.brand || ' ' || o.model) ORDER BY warranty DESC LIMIT 15`,
    from,
    to,
  ).map((r) => ({
    model: r.model as string,
    warranty: r.warranty as number,
    jobs: one(`SELECT COUNT(*) AS n FROM jobs j WHERE ${done} AND TRIM(j.brand || ' ' || j.model) = ?`, from, to, r.model).n as number,
  }));
  const topParts = q(
    `SELECT l.name, SUM(l.qty) AS qty, SUM(l.amount - l.discount_share) AS amount, SUM(l.cost) AS cost FROM job_lines l JOIN jobs j ON j.id = l.job_id
     WHERE ${done} AND l.state = 'approved' AND l.kind = 'part' GROUP BY l.name ORDER BY amount DESC LIMIT 20`,
    from,
    to,
  ).map((r) => ({ name: r.name as string, qty: r.qty as number, amount: r.amount as number, cost: r.cost as number }));
  const topLabor = q(
    `SELECT l.name, SUM(l.qty) AS qty, SUM(l.amount - l.discount_share) AS amount FROM job_lines l JOIN jobs j ON j.id = l.job_id
     WHERE ${done} AND l.state = 'approved' AND l.kind = 'labor' GROUP BY l.name ORDER BY amount DESC LIMIT 20`,
    from,
    to,
  ).map((r) => ({ name: r.name as string, qty: r.qty as number, amount: r.amount as number }));
  const lowStock = q('SELECT id, name, stock, min_stock FROM parts WHERE active = 1 AND stock <= min_stock ORDER BY stock - min_stock, name LIMIT 30').map((r) => ({
    id: r.id as string,
    name: r.name as string,
    stock: r.stock as number,
    minStock: r.min_stock as number,
  }));
  const { overdue: _o, ...wip } = statusCounts(ctx);
  void _o;
  const cash = q('SELECT kind, category, SUM(amount) AS amount FROM cash_entries WHERE deleted_at IS NULL AND day >= ? AND day <= ? GROUP BY kind, category ORDER BY kind, amount DESC', from, to).map((r) => ({
    kind: r.kind as 'in' | 'out',
    category: r.category as string,
    amount: r.amount as number,
  }));
  const cashIn = cash.filter((c) => c.kind === 'in').reduce((a, c) => a + c.amount, 0);
  const cashOut = cash.filter((c) => c.kind === 'out').reduce((a, c) => a + c.amount, 0);
  const newCustomers = one('SELECT COUNT(*) AS n FROM customers c WHERE (SELECT MIN(j.day) FROM jobs j WHERE j.customer_id = c.id) BETWEEN ? AND ?', from, to).n as number;
  const grossProfit = tot.revenue - lines.cost - lateRefunds;
  return {
    from,
    to,
    received,
    delivered: tot.n,
    cancelled,
    notRepaired: tot.not_repaired,
    revenue: tot.revenue,
    laborRevenue: lines.labor,
    partsRevenue: lines.parts,
    inspectionFees: tot.fees,
    discount: tot.discount,
    partsCost: lines.cost,
    grossProfit,
    refunds,
    byMethod,
    byDay: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    byTech,
    avgRepairHours: avg ? Math.round(avg / 360_000) / 10 : 0,
    onTimeRate: ontime.n ? Math.round((ontime.ok * 1000) / ontime.n) / 10 : null,
    warrantyJobs,
    repeatByModel,
    topParts,
    topLabor,
    lowStock,
    wip,
    cash,
    cashIn,
    cashOut,
    commission: pay.total.commission,
    profit: grossProfit + cashIn - cashOut,
    newCustomers,
  };
}

// ---------- Excel
const MONEY = '#,##0';

function sheet(wb: ExcelJS.Workbook, name: string, title: string, head: string[], rows: (string | number)[][], moneyCols: number[]) {
  const ws = wb.addWorksheet(name.slice(0, 31));
  ws.addRow([title]).font = { bold: true, size: 13 };
  ws.addRow([]);
  const h = ws.addRow(head);
  h.font = { bold: true };
  h.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  });
  for (const r of rows) ws.addRow(r);
  ws.columns.forEach((c, i) => {
    c.width = i === 0 ? 24 : 15;
    if (moneyCols.includes(i)) c.numFmt = MONEY;
  });
  return ws;
}

export async function reportXlsx(ctx: AppContext, actor: Actor, from: string, to: string, lang: Lang): Promise<Buffer> {
  const r = report(ctx, actor, from, to);
  const tr = (s: string) => translate(lang, s);
  const shop = getShop(ctx).name;
  const range = `${shop} · ${from} → ${to}`;
  const wb = new ExcelJS.Workbook();
  sheet(
    wb,
    tr('Tổng quan'),
    `${tr('Báo cáo')} ${range}`,
    [tr('Chỉ tiêu'), tr('Giá trị')],
    [
      [tr('Máy nhận'), r.received],
      [tr('Máy đã trả'), r.delivered],
      [tr('Không sửa'), r.notRepaired],
      [tr('Phiếu đã hủy'), r.cancelled],
      [tr('Doanh thu'), r.revenue],
      [tr('Tiền công'), r.laborRevenue],
      [tr('Tiền linh kiện'), r.partsRevenue],
      [tr('Phí kiểm tra'), r.inspectionFees],
      [tr('Giảm giá'), r.discount],
      [tr('Giá vốn linh kiện'), r.partsCost],
      [tr('Hoàn tiền'), r.refunds],
      [tr('Lãi gộp'), r.grossProfit],
      ...PAY_METHODS.map((m) => [tr(PAY_METHOD_LABELS[m]), r.byMethod[m]] as [string, number]),
      [tr('Thu khác'), r.cashIn],
      [tr('Chi'), r.cashOut],
      [tr('Lãi lỗ'), r.profit],
      [tr('Hoa hồng thợ'), r.commission],
      [tr('Thời gian sửa trung bình (giờ)'), r.avgRepairHours],
      [tr('Phiếu bảo hành'), r.warrantyJobs],
      [tr('Khách mới'), r.newCustomers],
    ],
    [1],
  );
  sheet(wb, tr('Theo ngày'), range, [tr('Ngày'), tr('Máy nhận'), tr('Máy đã trả'), tr('Doanh thu')], r.byDay.map((d) => [d.day, d.received, d.delivered, d.revenue]), [3]);
  sheet(
    wb,
    tr('Theo thợ'),
    range,
    [tr('Thợ'), tr('Phiếu đã trả'), tr('Tiền công'), tr('Hoa hồng'), tr('Giờ sửa TB')],
    r.byTech.map((s) => [s.name, s.jobs, s.laborRevenue, s.commission, s.avgHours]),
    [2, 3],
  );
  sheet(wb, tr('Linh kiện'), range, [tr('Linh kiện'), tr('Số lượng'), tr('Doanh thu'), tr('Giá vốn')], r.topParts.map((s) => [s.name, s.qty, s.amount, s.cost]), [2, 3]);
  sheet(wb, tr('Công việc'), range, [tr('Công việc'), tr('Số lượng'), tr('Doanh thu')], r.topLabor.map((s) => [s.name, s.qty, s.amount]), [2]);
  sheet(wb, tr('Lỗi lặp'), range, [tr('Model'), tr('Phiếu bảo hành'), tr('Máy đã trả')], r.repeatByModel.map((s) => [s.model, s.warranty, s.jobs]), []);
  sheet(wb, tr('Tồn thấp'), range, [tr('Linh kiện'), tr('Tồn'), tr('Tồn tối thiểu')], r.lowStock.map((s) => [s.name, s.stock, s.minStock]), []);
  sheet(wb, tr('Thu chi'), range, [tr('Nhóm'), tr('Loại'), tr('Số tiền')], r.cash.map((c) => [c.category, tr(c.kind === 'in' ? 'Thu' : 'Chi'), c.amount]), [2]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Danh sách phiếu theo bộ lọc (xuất Excel). */
export async function jobsXlsx(ctx: AppContext, actor: Actor, list: JobListItemDto[], lang: Lang): Promise<Buffer> {
  requirePerm(actor, 'job.view');
  const tr = (s: string) => translate(lang, s);
  const wb = new ExcelJS.Workbook();
  sheet(
    wb,
    tr('Phiếu sửa'),
    `${tr('Phiếu sửa')} ${getShop(ctx).name}`,
    [tr('Mã phiếu'), tr('Ngày nhận'), tr('Khách'), tr('Số điện thoại'), tr('Thiết bị'), tr('IMEI/Serial'), tr('Lỗi'), tr('Thợ'), tr('Trạng thái'), tr('Hẹn trả'), tr('Phải trả'), tr('Đã trả')],
    list.map((j) => [
      j.code,
      shopDay(ctx, j.createdAt),
      j.customerName,
      j.customerPhone,
      `${j.brand} ${j.model}`.trim(),
      j.imei,
      j.issue,
      j.techName,
      tr(JOB_STATUS_LABELS[j.status]),
      j.promisedAt ? shopDateTime(ctx, j.promisedAt) : '',
      j.due,
      j.paid,
    ]),
    [10, 11],
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function payrollXlsx(ctx: AppContext, actor: Actor, from: string, to: string, lang: Lang): Promise<Buffer> {
  const p = payroll(ctx, actor, from, to);
  const tr = (s: string) => translate(lang, s);
  const wb = new ExcelJS.Workbook();
  const head = [tr('Nhân viên'), tr('Phiếu đã trả'), tr('Tiền công'), tr('Hoa hồng'), tr('Thưởng'), tr('Lương cứng'), tr('Phạt'), tr('Tạm ứng'), tr('Còn nhận')];
  const line = (n: string, r: Omit<(typeof p.rows)[number], 'staffId' | 'name'>) => [n, r.jobs, r.revenue, r.commission, r.bonus, r.salary, r.penalty, r.advance, r.net];
  const ws = sheet(wb, tr('Tiền công'), `${tr('Bảng tiền công')} ${getShop(ctx).name} · ${from} → ${to}`, head, [...p.rows.map((r) => line(r.name, r)), line(tr('Tổng'), p.total)], [2, 3, 4, 5, 6, 7, 8]);
  ws.lastRow!.font = { bold: true };
  sheet(
    wb,
    tr('Khoản điều chỉnh'),
    `${from} → ${to}`,
    [tr('Ngày'), tr('Nhân viên'), tr('Loại'), tr('Số tiền'), tr('Ghi chú')],
    p.items.map((i) => [i.day, i.staffName, tr({ bonus: 'Thưởng', penalty: 'Phạt', advance: 'Tạm ứng', salary: 'Lương cứng' }[i.kind]), i.amount, i.note]),
    [3],
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
