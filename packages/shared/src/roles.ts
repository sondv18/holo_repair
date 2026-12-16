// SPDX-License-Identifier: GPL-3.0-or-later
// Vai trò và quyền của tiệm sửa chữa (docs/02-dac-ta.md mục 9).

export type SystemRole = 'owner' | 'manager' | 'cashier' | 'tech' | 'storekeeper';
export const SYSTEM_ROLES: SystemRole[] = ['owner', 'manager', 'cashier', 'tech', 'storekeeper'];

export const ROLE_LABELS: Record<SystemRole, string> = {
  owner: 'Chủ tiệm',
  manager: 'Quản lý',
  cashier: 'Tiếp nhận, thu ngân',
  tech: 'Kỹ thuật viên',
  storekeeper: 'Thủ kho',
};

export type Permission =
  | 'job.view' // xem phiếu, bảng việc
  | 'job.create' // tiếp nhận máy
  | 'job.work' // chẩn đoán, báo giá, cập nhật tiến độ sửa
  | 'job.assign' // phân thợ
  | 'job.approve' // ghi nhận khách duyệt / từ chối báo giá
  | 'job.deliver' // trả máy, thu tiền, cọc
  | 'job.price' // sửa giá khác bảng giá, giảm giá
  | 'job.cancel' // hủy phiếu, hoàn tiền
  | 'job.passcode' // xem mật khẩu máy khách (mỗi lần xem ghi nhật ký)
  | 'part.issue' // xuất / hoàn linh kiện theo phiếu
  | 'stock.manage' // danh mục linh kiện, nhập kho, điều chỉnh tồn
  | 'cash.manage' // thu chi, kiểm két
  | 'payroll.view_all'
  | 'payroll.manage'
  | 'payroll.close'
  | 'report.view'
  | 'customer.manage'
  | 'catalog.manage' // bảng giá công, nhân viên
  | 'settings.manage'
  | 'users.manage';

const MATRIX: Record<SystemRole, Permission[]> = {
  owner: [
    'job.view',
    'job.create',
    'job.work',
    'job.assign',
    'job.approve',
    'job.deliver',
    'job.price',
    'job.cancel',
    'job.passcode',
    'part.issue',
    'stock.manage',
    'cash.manage',
    'payroll.view_all',
    'payroll.manage',
    'payroll.close',
    'report.view',
    'customer.manage',
    'catalog.manage',
    'settings.manage',
    'users.manage',
  ],
  manager: [
    'job.view',
    'job.create',
    'job.work',
    'job.assign',
    'job.approve',
    'job.deliver',
    'job.price',
    'job.cancel',
    'job.passcode',
    'part.issue',
    'stock.manage',
    'cash.manage',
    'payroll.view_all',
    'payroll.manage',
    'report.view',
    'customer.manage',
  ],
  cashier: ['job.view', 'job.create', 'job.approve', 'job.deliver', 'customer.manage'],
  tech: ['job.view', 'job.work', 'job.passcode', 'part.issue'],
  storekeeper: ['job.view', 'part.issue', 'stock.manage'],
};

export function roleCan(role: SystemRole, p: Permission): boolean {
  return MATRIX[role]?.includes(p) ?? false;
}

export function permissionsOf(role: SystemRole): Permission[] {
  return [...(MATRIX[role] ?? [])];
}

export const isOwner = (r: SystemRole) => r === 'owner';
