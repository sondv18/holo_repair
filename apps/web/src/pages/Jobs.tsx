// SPDX-License-Identifier: GPL-3.0-or-later
// Danh sách phiếu sửa: lọc theo nhóm trạng thái, tìm theo mã phiếu, tên khách, số điện thoại, IMEI, model.
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { FileSpreadsheet, Plus, Search, ShieldCheck, Wrench } from 'lucide-react';
import { JOB_FILTERS, type JobFilter, type JobListItemDto, type JobStatus, type StaffDto, type WarrantyLookupDto } from '@repair/shared';
import { api, download, errMsg } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtDateTime, fmtVnd } from '../lib/format.ts';
import { toast, useApp } from '../lib/store.ts';
import { Button, Card, Empty, Input, Loading, Modal, PageHeader, Select, cx } from '../components/ui.tsx';
import { StatusBadge, deviceName } from '../components/JobBits.tsx';

const FILTER_LABELS: Record<JobFilter, string> = {
  open: 'Đang xử lý',
  mine: 'Việc của tôi',
  overdue: 'Trễ hẹn',
  ready: 'Chờ trả',
  quoted: 'Chờ khách duyệt',
  done: 'Đã trả',
  cancelled: 'Đã hủy',
  all: 'Tất cả',
};

type Counts = Record<JobStatus, number> & { overdue: number };

function useDebounced<T>(v: T, ms = 300): T {
  const [d, setD] = useState(v);
  useEffect(() => {
    const h = setTimeout(() => setD(v), ms);
    return () => clearTimeout(h);
  }, [v, ms]);
  return d;
}

export default function Jobs() {
  const can = useApp((s) => s.can);
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const filter = (JOB_FILTERS as readonly string[]).includes(sp.get('f') ?? '') ? (sp.get('f') as JobFilter) : 'open';
  const [q, setQ] = useState('');
  const [tech, setTech] = useState('');
  const [warranty, setWarranty] = useState(false);
  const dq = useDebounced(q.trim());
  const params = new URLSearchParams({ filter, q: dq, ...(tech ? { tech } : {}) }).toString();
  const list = useQuery({ queryKey: ['jobs', params], queryFn: () => api.get<JobListItemDto[]>(`/jobs?${params}`) });
  const counts = useQuery({ queryKey: ['job-counts'], queryFn: () => api.get<Counts>('/jobs/counts') });
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffDto[]>('/staff') });
  const techs = (staff.data ?? []).filter((s) => s.isTech);
  const c = counts.data;
  const countOf: Partial<Record<JobFilter, number>> = c
    ? {
        open: c.received + c.diagnosing + c.quoted + c.waiting_parts + c.repairing + c.testing + c.ready,
        overdue: c.overdue,
        ready: c.ready,
        quoted: c.quoted,
      }
    : {};
  const filters = JOB_FILTERS.filter((f) => f !== 'mine' || !can('job.assign'));

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('Phiếu sửa')}
        subtitle={t('Tìm theo mã phiếu, tên khách, số điện thoại, IMEI hoặc model')}
        actions={
          <>
            <Button data-tour="jobs-warranty" variant="secondary" onClick={() => setWarranty(true)}>
              <ShieldCheck size={16} /> {t('Tra bảo hành')}
            </Button>
            {can('report.view') && (
              <Button variant="secondary" onClick={() => void download(`/jobs/export?${params}`, 'phieu-sua.xlsx').catch((e) => toast(errMsg(e), 'error'))}>
                <FileSpreadsheet size={16} /> {t('Xuất Excel')}
              </Button>
            )}
            {can('job.create') && (
              <Button data-tour="jobs-new" onClick={() => nav('/jobs/new')}>
                <Plus size={16} /> {t('Tiếp nhận máy')}
              </Button>
            )}
          </>
        }
      />
      <div data-tour="jobs-filters" className="flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setSp(f === 'open' ? {} : { f }, { replace: true })}
            className={cx(
              'rounded-full border px-3 py-1 text-sm',
              filter === f ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300',
              f === 'overdue' && filter !== f && (countOf.overdue ?? 0) > 0 && 'border-red-300 text-red-700',
            )}
          >
            {t(FILTER_LABELS[f])}
            {countOf[f] !== undefined && <span className="ml-1.5 opacity-75">{countOf[f]}</span>}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <div data-tour="jobs-search" className="relative min-w-64 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder={t('Mã phiếu, tên, số điện thoại, IMEI…')} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </div>
        {can('job.assign') && techs.length > 0 && (
          <Select className="w-48" value={tech} onChange={(e) => setTech(e.target.value)}>
            <option value="">{t('Mọi kỹ thuật viên')}</option>
            {techs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
      </div>
      <div data-tour="jobs-list">
      <Card>
        {list.isLoading ? (
          <Loading />
        ) : !list.data?.length ? (
          <Empty icon={<Wrench size={28} />} title={t('Không có phiếu nào')}>
            {can('job.create') && filter === 'open' && !dq && t('Bấm Tiếp nhận máy khi khách mang máy tới.')}
          </Empty>
        ) : (
          <JobTable rows={list.data} />
        )}
      </Card>
      </div>
      <WarrantyDialog open={warranty} onClose={() => setWarranty(false)} />
    </div>
  );
}

export function JobTable({ rows, compact }: { rows: JobListItemDto[]; compact?: boolean }) {
  const can = useApp((s) => s.can);
  const money = can('job.price') || can('job.deliver');
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-slate-500">
          <tr>
            <th className="py-1 pr-3">{t('Mã phiếu')}</th>
            <th className="py-1 pr-3">{t('Khách')}</th>
            <th className="py-1 pr-3">{t('Thiết bị')}</th>
            {!compact && <th className="py-1 pr-3">{t('Lỗi khách báo')}</th>}
            <th className="py-1 pr-3">{t('Trạng thái')}</th>
            <th className="py-1 pr-3">{t('Kỹ thuật viên')}</th>
            <th className="py-1 pr-3">{t('Hẹn trả')}</th>
            {money && <th className="py-1 pr-3 text-right">{t('Phải trả')}</th>}
            {money && !compact && <th className="py-1 text-right">{t('Đã thu')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((j) => (
            <tr key={j.id} className="border-t border-slate-100 hover:bg-slate-50">
              <td className="py-2 pr-3 whitespace-nowrap">
                <Link to={`/jobs/${j.id}`} className="font-semibold text-brand-700 hover:underline">
                  {j.code}
                </Link>
                {j.isWarranty && <ShieldCheck size={14} className="ml-1 inline text-emerald-600" aria-label={t('Bảo hành')} />}
                <div className="text-xs text-slate-400">{fmtDateTime(j.createdAt)}</div>
              </td>
              <td className="py-2 pr-3">
                <div>{j.customerName || '—'}</div>
                <div className="text-xs text-slate-500">{j.customerPhone}</div>
              </td>
              <td className="py-2 pr-3">
                <div>{deviceName(j)}</div>
                {j.imei && <div className="text-xs text-slate-500">{j.imei}</div>}
              </td>
              {!compact && <td className="max-w-64 truncate py-2 pr-3 text-slate-600" title={j.issue}>{j.issue}</td>}
              <td className="py-2 pr-3">
                <StatusBadge status={j.status} result={j.result} />
              </td>
              <td className="py-2 pr-3">{j.techName || <span className="text-slate-400">{t('Chưa phân')}</span>}</td>
              <td className={cx('py-2 pr-3 whitespace-nowrap', j.overdue && 'font-semibold text-red-600')}>
                {j.deliveredAt ? fmtDate(new Date(j.deliveredAt).toISOString()) : j.promisedAt ? fmtDateTime(j.promisedAt) : '—'}
                {j.overdue && <div className="text-xs">{t('Trễ hẹn')}</div>}
              </td>
              {money && <td className="py-2 pr-3 text-right">{j.due ? fmtVnd(j.due) : '—'}</td>}
              {money && !compact && <td className="py-2 text-right">{j.paid ? fmtVnd(j.paid) : '—'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Tra bảo hành theo IMEI, số điện thoại hoặc mã phiếu; mở phiếu bảo hành từ phiếu gốc (BR-19). */
function WarrantyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const can = useApp((s) => s.can);
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 400);
  const r = useQuery({
    queryKey: ['warranty', dq],
    queryFn: () => api.get<WarrantyLookupDto>(`/warranty?q=${encodeURIComponent(dq)}`),
    enabled: open && dq.length >= 3,
  });
  return (
    <Modal open={open} onClose={onClose} title={t('Tra cứu bảo hành')} wide>
      <Input placeholder={t('IMEI, số điện thoại hoặc mã phiếu')} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div className="mt-3 space-y-2">
        {dq.length < 3 ? (
          <div className="text-sm text-slate-500">{t('Nhập ít nhất 3 ký tự.')}</div>
        ) : r.isLoading ? (
          <Loading />
        ) : !r.data?.jobs.length ? (
          <div className="text-sm text-slate-500">{t('Không tìm thấy phiếu đã trả máy.')}</div>
        ) : (
          r.data.jobs.map((j) => {
            const active = j.lines.some((l) => l.active);
            return (
              <div key={j.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/jobs/${j.id}`} className="font-semibold text-brand-700 hover:underline" onClick={onClose}>
                    {j.code}
                  </Link>
                  <span>{deviceName(j)}</span>
                  <span className="text-sm text-slate-500">
                    {j.customerName} {j.customerPhone}
                  </span>
                  <span className={cx('ml-auto text-sm font-semibold', active ? 'text-emerald-700' : 'text-slate-500')}>{active ? t('Còn bảo hành') : t('Hết bảo hành')}</span>
                </div>
                <ul className="mt-2 space-y-0.5 text-sm">
                  {j.lines.map((l) => (
                    <li key={l.id} className="flex gap-2">
                      <span className={l.active ? '' : 'text-slate-400 line-through'}>{l.name}</span>
                      <span className="ml-auto text-xs text-slate-500">{l.warrantyUntil ? `${t('đến')} ${fmtDateTime(l.warrantyUntil)}` : t('Không bảo hành')}</span>
                    </li>
                  ))}
                </ul>
                {can('job.create') && (
                  <div className="mt-2 text-right">
                    <Button
                      size="sm"
                      variant={active ? 'primary' : 'secondary'}
                      onClick={() => {
                        onClose();
                        nav(`/jobs/new?warrantyOf=${j.id}`);
                      }}
                    >
                      {t('Nhận bảo hành')}
                    </Button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}
