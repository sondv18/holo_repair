// SPDX-License-Identifier: GPL-3.0-or-later
// Nghiệp vụ tiệm sửa chữa: công sửa, nhân viên, linh kiện, PHIẾU VIỆC nhiều trạng thái (docs/02-dac-ta.md).
// Tiền là số nguyên đồng, thời gian là mili-giây UTC.
import { z } from 'zod';

const str = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(1_000_000_000);
const id = z.string().min(1).max(64);
const optId = z
  .string()
  .max(64)
  .nullish()
  .transform((v) => v || null);
const clientKey = z.string().min(8).max(64);

// ---------- công sửa (bảng giá công) và hoa hồng thợ
export const COMMISSION_KINDS = ['percent', 'fixed'] as const;
export type CommissionKind = (typeof COMMISSION_KINDS)[number];

export const ServiceInput = z.object({
  name: str(120).min(1, 'Nhập tên công việc'),
  groupName: str(60).default(''),
  price: money,
  /** Hoa hồng cho thợ: phần trăm (0–100) trên tiền công sau giảm giá, hoặc số tiền cố định mỗi lần làm (BR-22). */
  commissionKind: z.enum(COMMISSION_KINDS).default('percent'),
  commissionValue: money.default(0),
  /** Bảo hành mặc định của công việc này, ngày (0 = không bảo hành). */
  warrantyDays: z.number().int().min(0).max(3650).default(30),
  sort: z.number().int().min(0).max(100000).default(0),
  active: z.boolean().default(true),
});
export interface ServiceDto extends z.infer<typeof ServiceInput> {
  id: string;
}

// ---------- nhân viên
export const StaffInput = z.object({
  name: str(80).min(1, 'Nhập tên nhân viên'),
  phone: str(30).default(''),
  /** Tài khoản đăng nhập của chính nhân viên (không bắt buộc): để thợ thấy việc của mình, tiền công của mình. */
  userId: optId,
  sort: z.number().int().min(0).max(100000).default(0),
  active: z.boolean().default(true),
  /** Kỹ thuật viên: được phân phiếu, có dòng công. Không phải thợ: chỉ để tính lương cứng. */
  isTech: z.boolean().default(true),
});
export interface StaffDto extends z.infer<typeof StaffInput> {
  id: string;
}

// ---------- linh kiện, kho
export const PartInput = z.object({
  sku: str(40).default(''),
  name: str(160).min(1, 'Nhập tên linh kiện'),
  unit: str(20).default('cái'),
  /** Giá bán cho khách (trên báo giá). */
  price: money,
  minStock: z.number().int().min(0).max(1_000_000).default(0),
  /** Bảo hành linh kiện, ngày. */
  warrantyDays: z.number().int().min(0).max(3650).default(90),
  active: z.boolean().default(true),
});
export interface PartDto extends z.infer<typeof PartInput> {
  id: string;
  stock: number;
  /** Giá vốn bình quân hiện tại (BR-13). */
  cost: number;
  /** Đã duyệt trên phiếu đang mở mà chưa xuất (đang chờ linh kiện). */
  reserved: number;
}
export const StockInInput = z.object({
  clientKey,
  partId: id,
  qty: z.number().int().min(1).max(100000),
  unitCost: money,
  supplier: str(120).default(''),
  note: str(300).default(''),
});
export const StockAdjustInput = z.object({
  partId: id,
  /** Số lượng thực tế sau kiểm kê. */
  counted: z.number().int().min(0).max(1_000_000),
  reason: str(300).min(1, 'Nhập lý do điều chỉnh'),
});
export type StockMoveKind = 'in' | 'issue' | 'return' | 'adjust';
export interface StockMoveDto {
  id: string;
  partId: string;
  partName: string;
  kind: StockMoveKind;
  qty: number;
  unitCost: number;
  jobId: string | null;
  jobCode: string | null;
  note: string;
  by: string | null;
  at: number;
}

// ---------- phiếu việc
export const DEVICE_TYPES = ['phone', 'tablet', 'laptop', 'desktop', 'watch', 'other'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];
export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  phone: 'Điện thoại',
  tablet: 'Máy tính bảng',
  laptop: 'Laptop',
  desktop: 'Máy bàn',
  watch: 'Đồng hồ',
  other: 'Thiết bị khác',
};

export const JOB_STATUSES = ['received', 'diagnosing', 'quoted', 'waiting_parts', 'repairing', 'testing', 'ready', 'delivered', 'cancelled'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  received: 'Đã nhận',
  diagnosing: 'Đang kiểm tra',
  quoted: 'Chờ khách duyệt',
  waiting_parts: 'Chờ linh kiện',
  repairing: 'Đang sửa',
  testing: 'Kiểm thử',
  ready: 'Chờ trả',
  delivered: 'Đã trả',
  cancelled: 'Đã hủy',
};
export const JOB_STATUS_COLORS: Record<JobStatus, string> = {
  received: 'slate',
  diagnosing: 'blue',
  quoted: 'amber',
  waiting_parts: 'violet',
  repairing: 'blue',
  testing: 'teal',
  ready: 'emerald',
  delivered: 'slate',
  cancelled: 'red',
};
/** Phiếu còn trong tiệm (chưa trả, chưa hủy). */
export const OPEN_STATUSES: JobStatus[] = ['received', 'diagnosing', 'quoted', 'waiting_parts', 'repairing', 'testing', 'ready'];
export const isFinal = (s: JobStatus) => s === 'delivered' || s === 'cancelled';

/**
 * Chuyển trạng thái bằng tay (BR-06). Các bước khác đi qua thao tác riêng:
 * báo giá → quoted; khách duyệt → waiting_parts/repairing, từ chối hết → ready (không sửa);
 * trả máy → delivered; hủy → cancelled.
 */
export const JOB_FLOW: Record<JobStatus, JobStatus[]> = {
  received: ['diagnosing', 'ready'],
  diagnosing: ['ready'],
  quoted: [],
  waiting_parts: ['repairing', 'ready'],
  repairing: ['testing', 'waiting_parts', 'ready'],
  testing: ['ready', 'repairing'],
  ready: ['repairing'],
  delivered: [],
  cancelled: [],
};
/** Báo giá (lần đầu hoặc phát sinh) được lập ở các trạng thái này. */
export const QUOTABLE: JobStatus[] = ['received', 'diagnosing', 'quoted', 'waiting_parts', 'repairing', 'testing'];

export const PASSCODE_MODES = ['none', 'customer_unlocks', 'stored'] as const;
export type PasscodeMode = (typeof PASSCODE_MODES)[number];
export const PASSCODE_MODE_LABELS: Record<PasscodeMode, string> = {
  none: 'Không cần mật khẩu',
  customer_unlocks: 'Khách tự mở khi cần',
  stored: 'Lưu mã hóa, xóa khi trả máy',
};

export const PAY_METHODS = ['cash', 'transfer', 'card'] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const PAY_METHOD_LABELS: Record<PayMethod, string> = { cash: 'Tiền mặt', transfer: 'Chuyển khoản', card: 'Thẻ' };

export const APPROVAL_CHANNELS = ['in_store', 'phone', 'message'] as const;
export type ApprovalChannel = (typeof APPROVAL_CHANNELS)[number];
export const APPROVAL_CHANNEL_LABELS: Record<ApprovalChannel, string> = { in_store: 'Tại tiệm', phone: 'Gọi điện', message: 'Tin nhắn' };

const promised = z.number().int().min(0).nullish().transform((v) => v || null);

export const JobCreateInput = z.object({
  /** Chống tạo trùng khi bấm hai lần hoặc mạng gửi lại (BR-03). */
  clientKey,
  /** Khách cũ (id) hoặc khách mới (tên, số điện thoại) (BR-01). */
  customerId: optId,
  customerName: str(80).default(''),
  customerPhone: str(20)
    .default('')
    .transform((v) => v.replace(/[^\d+]/g, '')),
  deviceType: z.enum(DEVICE_TYPES).default('phone'),
  brand: str(60).default(''),
  model: str(120).min(1, 'Nhập model máy'),
  imei: str(60)
    .default('')
    .transform((v) => v.replace(/\s+/g, '')),
  /** Tình trạng bên ngoài lúc nhận: trầy, nứt, cấn, vào nước… */
  condition: str(500).default(''),
  /** Phụ kiện khách để lại: sạc, ốp, sim, thẻ nhớ… */
  accessories: str(300).default(''),
  /** Lỗi khách mô tả. */
  issue: str(1000).min(1, 'Nhập lỗi khách mô tả'),
  intakeNote: str(500).default(''),
  passcodeMode: z.enum(PASSCODE_MODES).default('none'),
  /** Chỉ gửi khi passcodeMode = stored; máy chủ mã hóa, không trả lại trong danh sách (BR-04). */
  passcode: str(100).default(''),
  promisedAt: promised,
  /** Chi phí dự kiến báo miệng lúc nhận (chưa phải báo giá). */
  estimate: money.default(0),
  techStaffId: optId,
  /** Phiếu bảo hành: id phiếu gốc đã trả (BR-19). */
  warrantyOf: optId,
  /** Cọc lúc nhận máy (không bắt buộc). */
  deposit: z.object({ method: z.enum(PAY_METHODS), amount: money }).nullish(),
});
export const JobEditInput = JobCreateInput.omit({ clientKey: true, deposit: true, warrantyOf: true, techStaffId: true, passcode: true, passcodeMode: true }).extend({
  reason: str(300).min(1, 'Nhập lý do sửa phiếu'),
});
export const JobStatusInput = z.object({
  /** Trạng thái người dùng đang thấy: khác trạng thái thật thì báo xung đột (BR-06). */
  from: z.enum(JOB_STATUSES),
  to: z.enum(JOB_STATUSES),
  /** Chuyển sang Chờ trả vì không sửa được (BR-10). */
  notRepaired: z.boolean().default(false),
  note: str(500).default(''),
});

export const LINE_KINDS = ['part', 'labor'] as const;
export type LineKind = (typeof LINE_KINDS)[number];
export type LineState = 'pending' | 'approved' | 'declined';

export const QuoteLineInput = z.object({
  kind: z.enum(LINE_KINDS),
  partId: optId,
  serviceId: optId,
  /** Tên tự nhập (khi không chọn từ danh mục, chỉ dòng công). */
  name: str(160).default(''),
  qty: z.number().int().min(1).max(999).default(1),
  /** Giá bán; bỏ trống = giá danh mục. Khác danh mục cần quyền sửa giá (BR-08). */
  price: money.optional(),
  /** Thợ làm dòng công; bỏ trống = thợ chính của phiếu. */
  staffId: optId,
  warrantyDays: z.number().int().min(0).max(3650).optional(),
  /** Dòng trên phiếu gốc được bảo hành (chỉ phiếu bảo hành) (BR-19). */
  warrantyLineId: optId,
});
export const QuoteInput = z.object({
  from: z.enum(JOB_STATUSES),
  diagnosis: str(1000).default(''),
  /** Các dòng CHỜ DUYỆT mới (thay toàn bộ dòng chờ duyệt cũ). Dòng đã duyệt giữ nguyên (BR-08). */
  lines: z.array(QuoteLineInput).max(40),
  /** Bỏ trống = giữ nguyên giá trị đang có trên phiếu. */
  inspectionFee: money.optional(),
  discount: money.optional(),
  discountReason: str(300).optional(),
});
export const ApproveInput = z.object({
  from: z.literal('quoted'),
  approve: z.array(id).max(60).default([]),
  decline: z.array(id).max(60).default([]),
  channel: z.enum(APPROVAL_CHANNELS).default('in_store'),
  note: str(300).default(''),
});
export const AssignInput = z.object({ techStaffId: id, note: str(300).default('') });
export const IssuePartInput = z.object({ clientKey, lineId: id, qty: z.number().int().min(1).max(999) });
export const ReturnPartInput = z.object({ lineId: id, qty: z.number().int().min(1).max(999), reason: str(300).min(1, 'Nhập lý do hoàn kho') });
export const PaymentInput = z.object({ clientKey, method: z.enum(PAY_METHODS), amount: money.min(1, 'Nhập số tiền'), note: str(300).default('') });
export const RefundInput = z.object({ clientKey, method: z.enum(PAY_METHODS), amount: money.min(1, 'Nhập số tiền'), reason: str(300).min(1, 'Nhập lý do hoàn tiền') });
export const DeliverInput = z.object({
  clientKey,
  from: z.literal('ready'),
  /** Thu nốt khi trả máy; tổng phải bằng số còn phải trả (BR-16). */
  payments: z.array(z.object({ method: z.enum(PAY_METHODS), amount: money })).max(3).default([]),
  /** Khách trả trước nhiều hơn số phải trả: hoàn lại bằng hình thức này. */
  refundMethod: z.enum(PAY_METHODS).default('cash'),
  receiverName: str(80).min(1, 'Nhập tên người nhận máy'),
  receiverPhone: str(20).default(''),
  /** Đã trả linh kiện cũ cho khách (BR-24). */
  oldPartsReturned: z.boolean().default(false),
  note: str(300).default(''),
});
export const JobCancelInput = z.object({
  reason: str(300).min(1, 'Nhập lý do hủy phiếu'),
  /** Phiếu đã thu tiền: hoàn lại bằng hình thức này (BR-17). */
  refundMethod: z.enum(PAY_METHODS).default('cash'),
});
export const NoteInput = z.object({ note: str(1000).min(1, 'Nhập ghi chú') });
export const PHOTO_KINDS = ['intake', 'repair', 'delivery'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];
export const PhotoInput = z.object({
  kind: z.enum(PHOTO_KINDS).default('intake'),
  /** data:image/jpeg;base64,… đã thu nhỏ ở máy khách (BR-05). */
  dataUrl: z.string().max(2_200_000),
  caption: str(120).default(''),
});
export const PasscodeViewInput = z.object({ reason: str(200).min(1, 'Nhập lý do xem mật khẩu') });

export const JOB_FILTERS = ['open', 'mine', 'overdue', 'ready', 'quoted', 'done', 'cancelled', 'all'] as const;
export type JobFilter = (typeof JOB_FILTERS)[number];
export const JobListQuery = z.object({
  q: str(80).default(''),
  filter: z.enum(JOB_FILTERS).default('open'),
  status: z.enum(JOB_STATUSES).optional(),
  tech: z.string().max(64).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

export interface JobLineDto {
  id: string;
  kind: LineKind;
  partId: string | null;
  serviceId: string | null;
  name: string;
  qty: number;
  price: number;
  amount: number;
  state: LineState;
  round: number;
  staffId: string | null;
  staffName: string;
  issuedQty: number;
  /** Giá vốn linh kiện đã xuất (tổng). */
  cost: number;
  warrantyDays: number;
  warrantyUntil: number | null;
  /** Dòng miễn phí do còn bảo hành phiếu gốc. */
  underWarranty: boolean;
  warrantyLineId: string | null;
  commission: number;
  decidedAt: number | null;
}
export interface JobPaymentDto {
  id: string;
  kind: 'deposit' | 'payment' | 'refund';
  method: PayMethod;
  amount: number;
  note: string;
  day: string;
  by: string | null;
  at: number;
}
export type JobEventKind =
  | 'create'
  | 'status'
  | 'quote'
  | 'approve'
  | 'assign'
  | 'issue'
  | 'return'
  | 'payment'
  | 'refund'
  | 'deliver'
  | 'cancel'
  | 'edit'
  | 'note'
  | 'photo'
  | 'passcode_view'
  | 'warranty';
export interface JobEventDto {
  id: string;
  kind: JobEventKind;
  fromStatus: JobStatus | null;
  toStatus: JobStatus | null;
  note: string;
  by: string | null;
  at: number;
}
export interface JobListItemDto {
  id: string;
  code: string;
  status: JobStatus;
  result: 'repaired' | 'not_repaired' | null;
  customerName: string;
  customerPhone: string;
  deviceType: DeviceType;
  brand: string;
  model: string;
  imei: string;
  issue: string;
  techStaffId: string | null;
  techName: string;
  promisedAt: number | null;
  overdue: boolean;
  due: number;
  paid: number;
  isWarranty: boolean;
  createdAt: number;
  statusAt: number;
  deliveredAt: number | null;
}
export interface JobDto extends JobListItemDto {
  day: string;
  customerId: string;
  condition: string;
  accessories: string;
  intakeNote: string;
  passcodeMode: PasscodeMode;
  hasPasscode: boolean;
  estimate: number;
  warrantyOf: string | null;
  warrantyOfCode: string | null;
  diagnosis: string;
  inspectionFee: number;
  discount: number;
  discountReason: string;
  quoteRound: number;
  approvedAmount: number;
  pendingAmount: number;
  balance: number;
  partsCost: number;
  oldPartsReturned: boolean;
  receiverName: string;
  receiverPhone: string;
  cancelReason: string | null;
  createdBy: string | null;
  lines: JobLineDto[];
  payments: JobPaymentDto[];
  events: JobEventDto[];
  photos: { id: string; kind: PhotoKind; caption: string; at: number }[];
  /** Phiếu bảo hành đã mở từ phiếu này. */
  warrantyJobs: { id: string; code: string; status: JobStatus }[];
}
export interface JobCreateResultDto {
  job: JobDto;
  /** Cảnh báo không chặn: IMEI đang có phiếu mở, phiếu gốc hết bảo hành… */
  warnings: string[];
}
export interface WarrantyLookupDto {
  jobs: (JobListItemDto & { lines: { id: string; name: string; warrantyUntil: number | null; active: boolean }[] })[];
}

/** Tiền của phiếu (BR-10, BR-16): khách chỉ trả các dòng đã duyệt; không duyệt dòng nào thì trả phí kiểm tra. */
export function jobDue(approvedAmount: number, discount: number, inspectionFee: number): number {
  return approvedAmount > 0 ? Math.max(0, approvedAmount - discount) : inspectionFee;
}

/** Ngày yyyy-mm-dd theo múi giờ (không phụ thuộc múi giờ của máy). */
export function dayOf(ms: number, timeZone?: string): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
  const get = (k: string) => p.find((x) => x.type === k)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Ngày giờ (yyyy-mm-dd hh:mm, 24 giờ) theo múi giờ cho trước; không có thì theo giờ máy. */
export function dateTimeOf(ms: number, timeZone?: string): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || undefined, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const get = (k: string) => p.find((x) => x.type === k)!.value;
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

/** Hoa hồng một dòng công (BR-22): phần trăm trên tiền sau giảm giá, hoặc cố định theo số lần làm. */
export function lineCommission(kind: CommissionKind, value: number, amountAfterDiscount: number, qty: number): number {
  return kind === 'percent' ? Math.round((amountAfterDiscount * Math.min(value, 100)) / 100) : value * qty;
}

/** Chia giảm giá cho các dòng theo tỷ lệ tiền, tổng khớp từng đồng. */
export function splitDiscount(amounts: number[], discount: number): number[] {
  const total = amounts.reduce((a, b) => a + b, 0);
  if (!total || !discount) return amounts.map(() => 0);
  const parts = amounts.map((a) => Math.floor((a * discount) / total));
  let rest = discount - parts.reduce((a, b) => a + b, 0);
  const order = amounts.map((a, i) => [a, i] as const).sort((x, y) => y[0] - x[0]);
  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) {
    const i = order[k]![1];
    parts[i] = parts[i]! + 1;
  }
  return parts;
}

/** Giá vốn bình quân gia quyền sau khi nhập thêm (BR-13), làm tròn đồng. */
export function movingAverageCost(stock: number, cost: number, inQty: number, inCost: number): number {
  const base = Math.max(stock, 0);
  if (base + inQty <= 0) return inCost;
  return Math.round((base * cost + inQty * inCost) / (base + inQty));
}
