// SPDX-License-Identifier: GPL-3.0-or-later
// Khách hàng, thu chi, tiền công, báo cáo (docs/02-dac-ta.md mục 6–8). Tiền là số nguyên đồng.
import { z } from 'zod';
import { COMMISSION_KINDS, type CommissionKind, type JobStatus, type PayMethod, PAY_METHODS } from './repair.ts';

const str = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(1_000_000_000);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ');

// ---------- khách hàng
export const CustomerInput = z.object({
  name: str(80).default(''),
  phone: str(20)
    .default('')
    .transform((v) => v.replace(/[^\d+]/g, '')),
  note: str(500).default(''),
});
export interface CustomerDto {
  id: string;
  name: string;
  phone: string;
  note: string;
  /** Số phiếu sửa (không tính phiếu hủy) và tổng tiền đã trả máy. */
  visits: number;
  spent: number;
  lastVisitAt: number | null;
  createdAt: number;
}

// ---------- hoa hồng riêng theo thợ (TC-01)
export const StaffRatesInput = z.object({
  rates: z.array(z.object({ serviceId: z.string().min(1).max(64), kind: z.enum(COMMISSION_KINDS), value: money })).max(500),
});
export interface StaffRateDto {
  serviceId: string;
  kind: CommissionKind;
  value: number;
}

// ---------- thu chi
export const CASH_KINDS = ['in', 'out'] as const;
export type CashKind = (typeof CASH_KINDS)[number];
/** Nhóm gợi ý; người dùng gõ nhóm khác được. */
export const CASH_CATEGORIES: Record<CashKind, string[]> = {
  in: ['Bán phụ kiện', 'Thu khác'],
  out: ['Mặt bằng', 'Điện nước', 'Dụng cụ', 'Lương', 'Tạm ứng', 'Nộp ngân hàng', 'Chi khác'],
};
export const CashEntryInput = z.object({
  kind: z.enum(CASH_KINDS),
  category: str(60).min(1, 'Chọn nhóm thu chi'),
  amount: money.min(1, 'Nhập số tiền'),
  method: z.enum(PAY_METHODS).default('cash'),
  note: str(300).default(''),
  day: day.optional(),
});
export interface CashEntryDto {
  id: string;
  day: string;
  kind: CashKind;
  category: string;
  amount: number;
  method: PayMethod;
  note: string;
  createdBy: string | null;
  createdAt: number;
}
export const CashCountInput = z.object({ day, counted: money, note: str(300).default('') });
export interface CashBookDto {
  day: string;
  /** Tồn đầu ngày = số kiểm két gần nhất trước ngày này (0 nếu chưa kiểm lần nào). */
  opening: number;
  openingFrom: string | null;
  /** Tiền mặt thu của phiếu sửa (cọc, thu khi trả) trừ tiền mặt hoàn lại. */
  ticketCash: number;
  cashIn: number;
  cashOut: number;
  expected: number;
  count: { counted: number; expected: number; diff: number; note: string; by: string | null; at: number } | null;
  entries: CashEntryDto[];
  /** Ngoài tiền mặt: chuyển khoản, thẻ của phiếu trong ngày (để đối chiếu sao kê). */
  /** Tiền mặt chi nhập linh kiện trong ngày (đã gồm trong cashOut nếu ghi phiếu chi). */
  ticketTransfer: number;
  ticketCard: number;
}

// ---------- tiền công
export const PAYROLL_KINDS = ['bonus', 'penalty', 'advance', 'salary'] as const;
export type PayrollKind = (typeof PAYROLL_KINDS)[number];
export const PAYROLL_KIND_LABELS: Record<PayrollKind, string> = { bonus: 'Thưởng', penalty: 'Phạt', advance: 'Tạm ứng', salary: 'Lương cứng' };
/** Lương cứng mỗi tháng của thợ, áp dụng từ ngày `from`. Bảng tiền công chia theo số ngày của kỳ trong tháng. */
export const StaffSalaryInput = z.object({ amount: money, from: day });
export interface StaffSalaryDto {
  /** Mức đang áp dụng hôm nay (0 = không có lương cứng). */
  amount: number;
  history: { from: string; amount: number; by: string | null }[];
}

export const PayrollItemInput = z.object({
  staffId: z.string().min(1).max(64),
  day,
  kind: z.enum(PAYROLL_KINDS),
  amount: money.min(1, 'Nhập số tiền'),
  note: str(300).default(''),
});
export interface PayrollItemDto {
  id: string;
  staffId: string;
  staffName: string;
  day: string;
  kind: PayrollKind;
  amount: number;
  note: string;
  createdBy: string | null;
  createdAt: number;
}
export interface PayrollRowDto {
  staffId: string;
  name: string;
  /** Số phiếu đã trả máy mà nhân viên là thợ chính. */
  jobs: number;
  /** Tiền công thợ làm (dòng công), sau giảm giá. */
  revenue: number;
  commission: number;
  bonus: number;
  penalty: number;
  advance: number;
  salary: number;
  /** Còn nhận = hoa hồng + thưởng + lương cứng − phạt − tạm ứng. */
  net: number;
}
export interface PayrollDto {
  from: string;
  to: string;
  rows: PayrollRowDto[];
  total: Omit<PayrollRowDto, 'staffId' | 'name'>;
  items: PayrollItemDto[];
  /** Kỳ đã chốt giao với khoảng đang xem. */
  closed: PayrollPeriodDto[];
}
export const PeriodInput = z.object({ from: day, to: day }).refine((p) => p.from <= p.to, { message: 'Ngày bắt đầu phải trước ngày kết thúc' });
export const ReopenInput = z.object({ reason: str(300).min(1, 'Nhập lý do mở chốt') });
export interface PayrollPeriodDto {
  id: string;
  from: string;
  to: string;
  status: 'closed' | 'reopened';
  closedBy: string | null;
  closedAt: number;
  reopenedBy: string | null;
  reopenedAt: number | null;
  reopenReason: string | null;
}

export function payrollNet(r: Pick<PayrollRowDto, 'commission' | 'bonus' | 'salary' | 'penalty' | 'advance'>): number {
  return r.commission + r.bonus + r.salary - r.penalty - r.advance;
}

// ---------- báo cáo (BR-25)
export interface ReportDto {
  from: string;
  to: string;
  /** Phiếu nhận trong kỳ, phiếu trả trong kỳ, phiếu hủy trong kỳ. */
  received: number;
  delivered: number;
  cancelled: number;
  notRepaired: number;
  /** Doanh thu = tiền phải trả của phiếu đã trả máy trong kỳ (sau giảm giá). */
  revenue: number;
  laborRevenue: number;
  partsRevenue: number;
  inspectionFees: number;
  discount: number;
  /** Giá vốn linh kiện đã lắp cho phiếu trả trong kỳ. */
  partsCost: number;
  grossProfit: number;
  refunds: number;
  byMethod: Record<PayMethod, number>;
  byDay: { day: string; received: number; delivered: number; revenue: number }[];
  byTech: { staffId: string; name: string; jobs: number; laborRevenue: number; commission: number; avgHours: number }[];
  /** Thời gian sửa trung bình, giờ: từ nhận máy đến Chờ trả. */
  avgRepairHours: number;
  onTimeRate: number | null;
  /** Lỗi lặp: phiếu bảo hành mở trong kỳ, theo model. */
  warrantyJobs: number;
  repeatByModel: { model: string; jobs: number; warranty: number }[];
  topParts: { name: string; qty: number; amount: number; cost: number }[];
  topLabor: { name: string; qty: number; amount: number }[];
  lowStock: { id: string; name: string; stock: number; minStock: number }[];
  wip: Record<JobStatus, number>;
  cash: { kind: CashKind; category: string; amount: number }[];
  cashIn: number;
  cashOut: number;
  commission: number;
  /** Lãi lỗ đơn giản = lãi gộp + thu khác − chi. */
  profit: number;
  newCustomers: number;
}
