// SPDX-License-Identifier: GPL-3.0-or-later
// Mảnh giao diện dùng chung cho phiếu việc: nhãn trạng thái, tên thiết bị.
import { DEVICE_TYPE_LABELS, JOB_STATUS_COLORS, JOB_STATUS_LABELS, type DeviceType, type JobStatus } from '@repair/shared';
import { t } from '../lib/i18n.ts';
import { Badge } from './ui.tsx';

export function StatusBadge({ status, result }: { status: JobStatus; result?: 'repaired' | 'not_repaired' | null }) {
  return (
    <Badge color={JOB_STATUS_COLORS[status]}>
      {t(JOB_STATUS_LABELS[status])}
      {result === 'not_repaired' && status !== 'cancelled' ? ` · ${t('Không sửa')}` : ''}
    </Badge>
  );
}

export const deviceName = (j: { deviceType: DeviceType; brand: string; model: string }) => `${j.brand} ${j.model}`.trim() || t(DEVICE_TYPE_LABELS[j.deviceType]);
