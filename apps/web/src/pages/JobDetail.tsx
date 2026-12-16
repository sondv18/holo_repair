// SPDX-License-Identifier: GPL-3.0-or-later
// Chi tiết một phiếu việc: thông tin máy, báo giá và duyệt, linh kiện, tiền, ảnh, lịch sử; nút thao tác theo trạng thái và quyền.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, KeyRound, PackageMinus, PackagePlus, Printer, ShieldCheck } from 'lucide-react';
import {
  APPROVAL_CHANNEL_LABELS,
  APPROVAL_CHANNELS,
  DEVICE_TYPE_LABELS,
  JOB_STATUS_LABELS,
  PASSCODE_MODE_LABELS,
  PAY_METHOD_LABELS,
  PAY_METHODS,
  isFinal,
  type ApprovalChannel,
  type JobDto,
  type JobEventKind,
  type JobLineDto,
  type JobStatus,
  type PartDto,
  type PayMethod,
  type ServiceDto,
  type StaffDto,
} from '@repair/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDateTime, fmtVnd, fromLocal, toLocal } from '../lib/format.ts';
import { useApp } from '../lib/store.ts';
import { useAct } from '../lib/act.ts';
import { newKey } from '../lib/live.ts';
import { printJob } from '../lib/print.ts';
import { shrinkImage } from '../lib/image.ts';
import { QrImage } from '../components/QrImage.tsx';
import { StatusBadge, deviceName } from '../components/JobBits.tsx';
import { Badge, Button, Card, Field, Input, Loading, Modal, Select, Textarea, cx } from '../components/ui.tsx';

const EVENT_LABELS: Record<JobEventKind, string> = {
  create: 'Tiếp nhận',
  status: 'Đổi trạng thái',
  quote: 'Báo giá',
  approve: 'Khách duyệt',
  assign: 'Phân thợ',
  issue: 'Xuất linh kiện',
  return: 'Hoàn kho',
  payment: 'Thu tiền',
  refund: 'Hoàn tiền',
  deliver: 'Trả máy',
  cancel: 'Hủy phiếu',
  edit: 'Sửa thông tin',
  note: 'Ghi chú',
  photo: 'Thêm ảnh',
  passcode_view: 'Xem mật khẩu máy',
  warranty: 'Bảo hành',
};
const LINE_STATE: Record<JobLineDto['state'], { label: string; color: string }> = {
  pending: { label: 'Chờ duyệt', color: 'amber' },
  approved: { label: 'Đã duyệt', color: 'emerald' },
  declined: { label: 'Từ chối', color: 'red' },
};

type Dialog = 'quote' | 'approve' | 'deliver' | 'cancel' | 'refund' | 'pay' | 'edit' | 'passcode' | 'notRepaired' | null;

export default function JobDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const q = useQuery({ queryKey: ['job', id], queryFn: () => api.get<JobDto>(`/jobs/${id}`) });
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffDto[]>('/staff') });
  const { busy, run } = useAct();
  const [dlg, setDlg] = useState<Dialog>(null);
  const [note, setNote] = useState('');
  if (q.isError) return <div className="p-6 text-slate-500">{t('Không tìm thấy phiếu')}</div>;
  if (!q.data) return <Loading />;
  const j = q.data;
  const set = (r: JobDto | undefined) => r && qc.setQueryData(['job', id], r);
  const act = async (name: string, fn: () => Promise<JobDto>, ok?: string) => set(await run(name, fn, ok));
  const status = (to: JobStatus, extra: Record<string, unknown> = {}) =>
    act(to, () => api.post<JobDto>(`/jobs/${id}/status`, { from: j.status, to, ...extra }), t('Đã chuyển sang {s}', { s: t(JOB_STATUS_LABELS[to]) }));
  const techs = (staff.data ?? []).filter((s) => s.isTech && s.active);
  const open = !isFinal(j.status);
  const work = can('job.work');
  const st = j.status;
  const canQuote = work && ['received', 'diagnosing', 'quoted', 'waiting_parts', 'repairing', 'testing'].includes(st);
  const canNotRepaired = work && ['received', 'diagnosing', 'waiting_parts', 'repairing', 'testing'].includes(st);

  // Nút bước tiếp theo theo trạng thái (bảng chuyển ở docs/02-dac-ta.md mục 3)
  const next: ReactNode[] = [];
  const B = (k: string, label: string, onClick: () => void, variant: 'primary' | 'outline' | 'danger' = 'primary') => (
    <Button key={k} variant={variant} onClick={onClick} loading={busy === k}>
      {label}
    </Button>
  );
  if (work && st === 'received') next.push(B('diagnosing', t('Bắt đầu kiểm tra'), () => void status('diagnosing')));
  if (canQuote) next.push(B('quote', st === 'received' || st === 'diagnosing' ? t('Lập báo giá') : st === 'quoted' ? t('Sửa báo giá') : t('Báo giá phát sinh'), () => setDlg('quote'), st === 'quoted' ? 'outline' : st === 'received' || st === 'diagnosing' ? 'primary' : 'outline'));
  if (can('job.approve') && st === 'quoted') next.push(B('approve', t('Ghi nhận khách duyệt'), () => setDlg('approve')));
  if (work && st === 'waiting_parts') next.push(B('repairing', t('Bắt đầu sửa'), () => void status('repairing')));
  if (work && st === 'repairing') {
    next.push(B('testing', t('Chuyển kiểm thử'), () => void status('testing')));
    next.push(B('waiting_parts', t('Chờ linh kiện'), () => void status('waiting_parts'), 'outline'));
  }
  if (work && st === 'testing') {
    next.push(B('ready', t('Sửa xong, chờ trả'), () => void status('ready')));
    next.push(B('repairing', t('Sửa lại'), () => void status('repairing'), 'outline'));
  }
  if (can('job.deliver') && st === 'ready') next.push(B('deliver', t('Trả máy'), () => setDlg('deliver')));
  if (work && st === 'ready') next.push(B('repairing', t('Mở lại để sửa'), () => void status('repairing'), 'outline'));
  if (canNotRepaired) next.push(B('notRepaired', t('Không sửa được'), () => setDlg('notRepaired'), 'outline'));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <button className="mb-1 flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800" onClick={() => nav(-1)}>
            <ArrowLeft size={14} /> {t('Phiếu sửa')}
          </button>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-slate-900">
            {j.code} <StatusBadge status={j.status} result={j.result} />
            {j.overdue && <Badge color="red">{t('Trễ hẹn')}</Badge>}
            {j.isWarranty && <Badge color="violet">{t('Bảo hành')}</Badge>}
          </h1>
          <div className="mt-1 text-sm text-slate-500">
            {deviceName(j)} · {j.customerName} {j.customerPhone} · {t('Nhận lúc {at}', { at: fmtDateTime(j.createdAt) })}
            {j.createdBy && ` · ${j.createdBy}`}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void printJob(j.id, 'receipt')}>
            <Printer size={14} /> {t('Biên nhận')}
          </Button>
          {j.lines.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => void printJob(j.id, 'quote')}>
              <Printer size={14} /> {t('Báo giá')}
            </Button>
          )}
          {j.status === 'delivered' && (
            <Button variant="outline" size="sm" onClick={() => void printJob(j.id, 'delivery')}>
              <Printer size={14} /> {t('Phiếu trả máy')}
            </Button>
          )}
        </div>
      </div>

      {(next.length > 0 || open) && (
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            {next}
            <span className="flex-1" />
            {open && can('job.deliver') && (
              <Button variant="ghost" size="sm" onClick={() => setDlg('pay')}>
                {t('Thu cọc')}
              </Button>
            )}
            {open && can('job.create') && (
              <Button variant="ghost" size="sm" onClick={() => setDlg('edit')}>
                {t('Sửa thông tin')}
              </Button>
            )}
            {open && can('job.cancel') && (
              <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setDlg('cancel')}>
                {t('Hủy phiếu')}
              </Button>
            )}
          </div>
        </Card>
      )}
      {j.status === 'delivered' && (
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-slate-600">
              {t('Đã trả máy cho {name} lúc {at}', { name: j.receiverName, at: fmtDateTime(j.deliveredAt) })}
              {j.oldPartsReturned && ` · ${t('Đã trả linh kiện cũ')}`}
            </span>
            <span className="flex-1" />
            {can('job.create') && (
              <Button variant="outline" size="sm" onClick={() => nav(`/jobs/new?warrantyOf=${j.id}`)}>
                <ShieldCheck size={14} /> {t('Nhận bảo hành')}
              </Button>
            )}
            {can('job.cancel') && j.paid > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setDlg('refund')}>
                {t('Hoàn tiền')}
              </Button>
            )}
          </div>
        </Card>
      )}
      {j.status === 'cancelled' && j.cancelReason && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {t('Đã hủy')}: {j.cancelReason}
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-4">
          <Card title={t('Máy và khách')}>
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 text-sm">
              <Info k={t('Khách')} v={`${j.customerName} · ${j.customerPhone}`} />
              <Info k={t('Thiết bị')} v={`${deviceName(j)} (${t(DEVICE_TYPE_LABELS[j.deviceType])})`} />
              <Info k="IMEI/Serial" v={j.imei || '—'} />
              <Info k={t('Lỗi khách báo')} v={j.issue} />
              <Info k={t('Tình trạng')} v={j.condition || '—'} />
              <Info k={t('Phụ kiện kèm')} v={j.accessories || t('Không')} />
              {j.intakeNote && <Info k={t('Ghi chú nhận')} v={j.intakeNote} />}
              <Info k={t('Hẹn trả')} v={j.promisedAt ? fmtDateTime(j.promisedAt) : '—'} />
              {j.estimate > 0 && <Info k={t('Dự kiến')} v={fmtVnd(j.estimate)} />}
              {j.warrantyOf && (
                <Info
                  k={t('Phiếu gốc')}
                  v={
                    <Link className="text-brand-700 underline" to={`/jobs/${j.warrantyOf}`}>
                      {j.warrantyOfCode}
                    </Link>
                  }
                />
              )}
              <Info
                k={t('Mật khẩu máy')}
                v={
                  <span className="flex items-center gap-2">
                    {t(PASSCODE_MODE_LABELS[j.passcodeMode])}
                    {j.hasPasscode && can('job.passcode') && (
                      <Button size="xs" variant="outline" onClick={() => setDlg('passcode')}>
                        <KeyRound size={12} /> {t('Xem')}
                      </Button>
                    )}
                  </span>
                }
              />
              <Info
                k={t('Kỹ thuật viên')}
                v={
                  can('job.assign') && open ? (
                    <Select
                      className="h-8 max-w-56"
                      value={j.techStaffId ?? ''}
                      onChange={(e) => e.target.value && void act('assign', () => api.post<JobDto>(`/jobs/${id}/assign`, { techStaffId: e.target.value }), t('Đã phân thợ'))}
                    >
                      <option value="">{t('Chưa phân')}</option>
                      {techs.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    j.techName || '—'
                  )
                }
              />
            </dl>
            {j.warrantyJobs.length > 0 && (
              <div className="mt-3 text-sm">
                {t('Phiếu bảo hành')}:{' '}
                {j.warrantyJobs.map((w) => (
                  <Link key={w.id} to={`/jobs/${w.id}`} className="mr-2 text-brand-700 underline">
                    {w.code}
                  </Link>
                ))}
              </div>
            )}
          </Card>
          <Photos job={j} onChange={set} />
        </div>

        <div className="space-y-4">
          <Lines job={j} onChange={set} />
          <Money job={j} />
          <Card title={t('Lịch sử phiếu')}>
            <ol className="space-y-2 text-sm">
              {[...j.events].reverse().map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="w-32 shrink-0 text-xs text-slate-500">{fmtDateTime(e.at)}</span>
                  <span className="min-w-0 flex-1">
                    <b className="font-semibold">{t(EVENT_LABELS[e.kind] ?? e.kind)}</b>
                    {e.fromStatus && e.toStatus && e.fromStatus !== e.toStatus && (
                      <span className="text-slate-500">
                        {' '}
                        · {t(JOB_STATUS_LABELS[e.fromStatus])} → {t(JOB_STATUS_LABELS[e.toStatus])}
                      </span>
                    )}
                    {e.note && <span className="block text-slate-600">{e.note}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">{e.by}</span>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex gap-2">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Thêm ghi chú (khách gọi, hẹn lại…)')} className="h-9" />
              <Button
                size="sm"
                disabled={!note.trim()}
                loading={busy === 'note'}
                onClick={async () => {
                  const r = await run('note', () => api.post<JobDto>(`/jobs/${id}/notes`, { note }));
                  if (r) {
                    set(r);
                    setNote('');
                  }
                }}
              >
                {t('Ghi')}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {dlg === 'quote' && <QuoteDialog job={j} onClose={() => setDlg(null)} onDone={set} />}
      {dlg === 'approve' && <ApproveDialog job={j} onClose={() => setDlg(null)} onDone={set} />}
      {dlg === 'deliver' && <DeliverDialog job={j} onClose={() => setDlg(null)} onDone={set} />}
      {dlg === 'pay' && <PayDialog job={j} refund={false} onClose={() => setDlg(null)} onDone={set} />}
      {dlg === 'refund' && <PayDialog job={j} refund onClose={() => setDlg(null)} onDone={set} />}
      {dlg === 'cancel' && <CancelDialog job={j} onClose={() => setDlg(null)} onDone={set} />}
      {dlg === 'edit' && <EditDialog job={j} onClose={() => setDlg(null)} onDone={set} />}
      {dlg === 'passcode' && <PasscodeDialog job={j} onClose={() => setDlg(null)} />}
      {dlg === 'notRepaired' && (
        <ReasonDialog
          title={t('Không sửa được hoặc khách thôi sửa')}
          hint={t('Phiếu chuyển sang Chờ trả, khách trả phí kiểm tra {fee}. Linh kiện đã xuất phải hoàn kho trước.', { fee: fmtVnd(j.inspectionFee) })}
          onClose={() => setDlg(null)}
          onOk={async (reason) => {
            await status('ready', { notRepaired: true, note: reason });
            setDlg(null);
          }}
        />
      )}
    </div>
  );
}

const Info = ({ k, v }: { k: string; v: ReactNode }) => (
  <>
    <dt className="text-slate-500">{k}</dt>
    <dd className="min-w-0 break-words">{v}</dd>
  </>
);

// ---------- hạng mục báo giá, linh kiện
function Lines({ job: j, onChange }: { job: JobDto; onChange: (r: JobDto | undefined) => void }) {
  const can = useApp((s) => s.can);
  const { busy, run } = useAct();
  const [ret, setRet] = useState<JobLineDto | null>(null);
  const issueOk = can('part.issue') && ['waiting_parts', 'repairing', 'testing'].includes(j.status);
  const issue = async (l: JobLineDto) => onChange(await run(`i${l.id}`, () => api.post<JobDto>(`/jobs/${j.id}/issue`, { clientKey: newKey(), lineId: l.id, qty: l.qty - l.issuedQty }), t('Đã xuất kho')));
  const rounds = [...new Set(j.lines.map((l) => l.round))];
  return (
    <Card title={t('Báo giá và hạng mục')} actions={j.quoteRound > 0 && <span className="text-xs text-slate-500">{t('Lần báo giá: {n}', { n: j.quoteRound })}</span>}>
      {j.diagnosis && (
        <p className="mb-3 text-sm">
          <b className="font-semibold">{t('Chẩn đoán')}:</b> {j.diagnosis}
        </p>
      )}
      {j.lines.length === 0 ? (
        <p className="text-sm text-slate-500">{t('Chưa có báo giá. Kỹ thuật viên kiểm tra máy rồi lập báo giá cho khách duyệt.')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1 pr-2">{t('Hạng mục')}</th>
                <th className="py-1 pr-2 text-right">{t('SL')}</th>
                <th className="py-1 pr-2 text-right">{t('Thành tiền')}</th>
                <th className="py-1 pr-2">{t('Trạng thái')}</th>
                <th className="py-1" />
              </tr>
            </thead>
            {rounds.map((r) => (
              <tbody key={r} className="border-t border-slate-100">
                {rounds.length > 1 && (
                  <tr>
                    <td colSpan={5} className="pt-2 text-xs font-semibold text-slate-400">
                      {r === 1 ? t('Báo giá đầu') : t('Phát sinh lần {n}', { n: r })}
                    </td>
                  </tr>
                )}
                {j.lines
                  .filter((l) => l.round === r)
                  .map((l) => (
                    <tr key={l.id} className={cx('align-top', l.state === 'declined' && 'text-slate-400')}>
                      <td className="py-1.5 pr-2">
                        <div className={cx('font-medium', l.state === 'declined' && 'line-through')}>
                          {l.name} {l.underWarranty && <Badge color="violet">{t('Bảo hành')}</Badge>}
                        </div>
                        <div className="text-xs text-slate-500">
                          {l.kind === 'part' ? t('Linh kiện') : t('Công')}
                          {l.staffName && ` · ${l.staffName}`}
                          {l.warrantyUntil ? ` · ${t('BH đến {day}', { day: new Date(l.warrantyUntil).toLocaleDateString() })}` : l.warrantyDays > 0 ? ` · ${t('BH {n} ngày', { n: l.warrantyDays })}` : ''}
                          {l.kind === 'part' && l.state === 'approved' && ` · ${t('Đã xuất {a}/{b}', { a: l.issuedQty, b: l.qty })}`}
                        </div>
                      </td>
                      <td className="py-1.5 pr-2 text-right">{l.qty}</td>
                      <td className="py-1.5 pr-2 text-right font-semibold">{fmtVnd(l.amount)}</td>
                      <td className="py-1.5 pr-2">
                        <Badge color={LINE_STATE[l.state].color}>{t(LINE_STATE[l.state].label)}</Badge>
                      </td>
                      <td className="py-1.5 text-right whitespace-nowrap">
                        {issueOk && l.kind === 'part' && l.state === 'approved' && l.issuedQty < l.qty && (
                          <Button size="xs" onClick={() => void issue(l)} loading={busy === `i${l.id}`}>
                            <PackageMinus size={12} /> {t('Xuất kho')}
                          </Button>
                        )}
                        {can('part.issue') && !isFinal(j.status) && l.kind === 'part' && l.issuedQty > 0 && (
                          <Button size="xs" variant="ghost" onClick={() => setRet(l)}>
                            <PackagePlus size={12} /> {t('Hoàn kho')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
      {ret && (
        <ReasonDialog
          title={t('Hoàn kho {name}', { name: ret.name })}
          hint={t('Hoàn toàn bộ {n} đã xuất về kho.', { n: ret.issuedQty })}
          onClose={() => setRet(null)}
          onOk={async (reason) => {
            onChange(await run('ret', () => api.post<JobDto>(`/jobs/${j.id}/return`, { lineId: ret.id, qty: ret.issuedQty, reason }), t('Đã hoàn kho')));
            setRet(null);
          }}
        />
      )}
    </Card>
  );
}

// ---------- tiền
function Money({ job: j }: { job: JobDto }) {
  return (
    <Card title={t('Tiền')}>
      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Stat k={t('Đã duyệt')} v={fmtVnd(j.approvedAmount)} />
        <Stat k={t('Giảm giá')} v={fmtVnd(j.discount)} hint={j.discountReason} />
        <Stat k={j.approvedAmount ? t('Phải trả') : t('Phí kiểm tra')} v={fmtVnd(j.due)} strong />
        <Stat k={j.balance >= 0 ? t('Còn lại') : t('Trả lại khách')} v={fmtVnd(Math.abs(j.balance))} strong />
      </div>
      {j.pendingAmount > 0 && <p className="mt-2 text-sm text-amber-700">{t('Đang chờ khách duyệt: {n}', { n: fmtVnd(j.pendingAmount) })}</p>}
      {j.payments.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {j.payments.map((p) => (
            <li key={p.id} className="flex gap-3 py-1.5">
              <span className="w-32 text-xs text-slate-500">{fmtDateTime(p.at)}</span>
              <span className="flex-1">
                {p.kind === 'refund' ? t('Hoàn tiền') : p.kind === 'deposit' ? t('Đặt cọc') : t('Thu khi trả máy')} · {t(PAY_METHOD_LABELS[p.method])}
                {p.note && <span className="text-slate-500"> · {p.note}</span>}
              </span>
              <span className={cx('font-semibold', p.kind === 'refund' && 'text-red-600')}>
                {p.kind === 'refund' ? '−' : '+'}
                {fmtVnd(p.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
const Stat = ({ k, v, strong, hint }: { k: string; v: string; strong?: boolean; hint?: string }) => (
  <div className="rounded-lg bg-slate-50 p-2" title={hint}>
    <div className="text-xs text-slate-500">{k}</div>
    <div className={strong ? 'font-bold' : 'font-semibold'}>{v}</div>
  </div>
);

// ---------- ảnh
function Photos({ job: j, onChange }: { job: JobDto; onChange: (r: JobDto | undefined) => void }) {
  const { busy, run } = useAct();
  const [view, setView] = useState<string | null>(null);
  const add = async (files: FileList | null) => {
    for (const f of [...(files ?? [])]) {
      const dataUrl = await shrinkImage(f);
      onChange(await run('photo', () => api.post<JobDto>(`/jobs/${j.id}/photos`, { kind: j.status === 'received' ? 'intake' : j.status === 'delivered' ? 'delivery' : 'repair', dataUrl })));
    }
  };
  return (
    <Card
      title={t('Ảnh tình trạng')}
      actions={
        j.status !== 'cancelled' &&
        j.photos.length < 8 && (
          <label className={cx('inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold hover:bg-slate-50', busy && 'opacity-50')}>
            <Camera size={14} /> {t('Thêm ảnh')}
            <input type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => void add(e.target.files)} />
          </label>
        )
      }
    >
      {j.photos.length === 0 ? (
        <p className="text-sm text-slate-500">{t('Chụp các mặt máy lúc nhận để tránh tranh chấp trầy xước.')}</p>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {j.photos.map((p) => (
            <button key={p.id} className="aspect-square overflow-hidden rounded-lg border border-slate-200" onClick={() => setView(p.id)}>
              <img src={`/api/v1/jobs/${j.id}/photos/${p.id}`} alt={p.caption} className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {view && (
        <Modal open wide onClose={() => setView(null)} title={t('Ảnh')}>
          <img src={`/api/v1/jobs/${j.id}/photos/${view}`} alt="" className="mx-auto max-h-[70vh]" />
        </Modal>
      )}
    </Card>
  );
}

// ---------- hộp thoại
interface DlgProps {
  job: JobDto;
  onClose: () => void;
  onDone: (r: JobDto | undefined) => void;
}
const Foot = ({ onClose, onOk, busy, label, disabled, danger }: { onClose: () => void; onOk: () => void; busy: boolean; label: string; disabled?: boolean; danger?: boolean }) => (
  <>
    <Button variant="ghost" onClick={onClose}>
      {t('Đóng')}
    </Button>
    <Button variant={danger ? 'danger' : 'primary'} onClick={onOk} loading={busy} disabled={disabled}>
      {label}
    </Button>
  </>
);

function ReasonDialog({ title, hint, onClose, onOk }: { title: string; hint?: string; onClose: () => void; onOk: (reason: string) => Promise<void> }) {
  const [r, setR] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <Foot
          onClose={onClose}
          busy={busy}
          label={t('Xác nhận')}
          disabled={!r.trim()}
          onOk={async () => {
            setBusy(true);
            await onOk(r.trim());
            setBusy(false);
          }}
        />
      }
    >
      {hint && <p className="mb-3 text-sm text-slate-600">{hint}</p>}
      <Field label={t('Lý do')}>
        <Input value={r} onChange={(e) => setR(e.target.value)} autoFocus />
      </Field>
    </Modal>
  );
}

interface DraftLine {
  kind: 'part' | 'labor';
  partId: string;
  serviceId: string;
  name: string;
  qty: number;
  price: number;
  warrantyLineId: string;
}

function QuoteDialog({ job: j, onClose, onDone }: DlgProps) {
  const can = useApp((s) => s.can);
  const parts = useQuery({ queryKey: ['parts'], queryFn: () => api.get<PartDto[]>('/parts') });
  const services = useQuery({ queryKey: ['services'], queryFn: () => api.get<ServiceDto[]>('/services') });
  const orig = useQuery({ queryKey: ['job', j.warrantyOf], queryFn: () => api.get<JobDto>(`/jobs/${j.warrantyOf}`), enabled: !!j.warrantyOf });
  const { busy, run } = useAct();
  const canPrice = can('job.price');
  const [diagnosis, setDiagnosis] = useState(j.diagnosis);
  const [lines, setLines] = useState<DraftLine[]>(() =>
    j.lines
      .filter((l) => l.state === 'pending')
      .map((l) => ({ kind: l.kind, partId: l.partId ?? '', serviceId: l.serviceId ?? '', name: l.name, qty: l.qty, price: l.price, warrantyLineId: l.warrantyLineId ?? '' })),
  );
  const [discount, setDiscount] = useState(j.discount);
  const [reason, setReason] = useState(j.discountReason);
  const [fee, setFee] = useState(j.inspectionFee);
  const partMap = useMemo(() => new Map((parts.data ?? []).map((p) => [p.id, p])), [parts.data]);
  const svcMap = useMemo(() => new Map((services.data ?? []).map((s) => [s.id, s])), [services.data]);
  const upd = (k: number, x: Partial<DraftLine>) => setLines(lines.map((l, i) => (i === k ? { ...l, ...x } : l)));
  const addPart = (id: string) => {
    const p = partMap.get(id);
    if (p) setLines([...lines, { kind: 'part', partId: p.id, serviceId: '', name: p.name, qty: 1, price: p.price, warrantyLineId: '' }]);
  };
  const addSvc = (id: string) => {
    if (id === '_free') return setLines([...lines, { kind: 'labor', partId: '', serviceId: '', name: '', qty: 1, price: 0, warrantyLineId: '' }]);
    const s = svcMap.get(id);
    if (s) setLines([...lines, { kind: 'labor', partId: '', serviceId: s.id, name: s.name, qty: 1, price: s.price, warrantyLineId: '' }]);
  };
  const total = j.approvedAmount + lines.reduce((a, l) => a + l.price * l.qty, 0);
  const save = async () => {
    const body = {
      from: j.status,
      diagnosis,
      lines: lines.map((l) => ({
        kind: l.kind,
        partId: l.partId || null,
        serviceId: l.serviceId || null,
        name: l.kind === 'labor' && !l.serviceId ? l.name : '',
        qty: l.qty,
        price: l.price,
        warrantyLineId: l.warrantyLineId || null,
      })),
      ...(canPrice ? { discount, discountReason: reason, inspectionFee: fee } : {}),
    };
    const r = await run('q', () => api.post<JobDto>(`/jobs/${j.id}/quote`, body), t('Đã lưu báo giá'));
    if (r) {
      onDone(r);
      onClose();
    }
  };
  const origLines = (orig.data?.lines ?? []).filter((l) => l.state === 'approved');
  return (
    <Modal open wide="xl" onClose={onClose} title={t('Báo giá {code}', { code: j.code })} footer={<Foot onClose={onClose} onOk={() => void save()} busy={busy === 'q'} label={t('Lưu báo giá')} />}>
      <div className="space-y-3">
        <Field label={t('Chẩn đoán của kỹ thuật')}>
          <Textarea rows={2} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
        </Field>
        {j.approvedAmount > 0 && <p className="text-sm text-slate-600">{t('Đã duyệt trước đó: {n}. Các dòng dưới đây là phần phát sinh, khách cần duyệt lại.', { n: fmtVnd(j.approvedAmount) })}</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          <Select value="" onChange={(e) => addPart(e.target.value)}>
            <option value="">{t('+ Thêm linh kiện từ kho')}</option>
            {(parts.data ?? [])
              .filter((p) => p.active)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {fmtVnd(p.price)} · {t('tồn {n}', { n: p.stock })}
                </option>
              ))}
          </Select>
          <Select value="" onChange={(e) => addSvc(e.target.value)}>
            <option value="">{t('+ Thêm công việc')}</option>
            {(services.data ?? [])
              .filter((s) => s.active)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {fmtVnd(s.price)}
                </option>
              ))}
            <option value="_free">{t('Công việc khác (tự nhập)')}</option>
          </Select>
        </div>
        {lines.length === 0 ? (
          <p className="text-sm text-slate-500">{t('Chưa có hạng mục mới. Lưu chỉ để cập nhật chẩn đoán.')}</p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {lines.map((l, k) => {
              const p = l.partId ? partMap.get(l.partId) : null;
              const catalog = l.kind === 'part' ? p?.price : l.serviceId ? svcMap.get(l.serviceId)?.price : undefined;
              return (
                <div key={k} className="flex flex-wrap items-center gap-2 p-2 text-sm">
                  <Badge color={l.kind === 'part' ? 'blue' : 'teal'}>{l.kind === 'part' ? t('Linh kiện') : t('Công')}</Badge>
                  {l.kind === 'labor' && !l.serviceId ? (
                    <Input className="h-8 min-w-40 flex-1" value={l.name} placeholder={t('Tên công việc')} onChange={(e) => upd(k, { name: e.target.value })} />
                  ) : (
                    <span className="min-w-40 flex-1 font-medium">
                      {l.name}
                      {p && p.stock < l.qty && <span className="ml-1 text-xs text-amber-700">{t('(kho còn {n})', { n: p.stock })}</span>}
                    </span>
                  )}
                  {j.warrantyOf && (
                    <Select className="h-8 w-48 text-xs" value={l.warrantyLineId} onChange={(e) => upd(k, { warrantyLineId: e.target.value })}>
                      <option value="">{t('Không bảo hành')}</option>
                      {origLines.map((o) => (
                        <option key={o.id} value={o.id}>
                          {t('BH: {name}', { name: o.name })}
                        </option>
                      ))}
                    </Select>
                  )}
                  <Input className="h-8 w-16" type="number" min={1} value={l.qty} onChange={(e) => upd(k, { qty: Math.max(1, Number(e.target.value) || 1) })} />
                  <Input
                    className="h-8 w-28"
                    type="number"
                    min={0}
                    step={1000}
                    value={l.price}
                    disabled={!canPrice && catalog !== undefined}
                    onChange={(e) => upd(k, { price: Math.max(0, Number(e.target.value) || 0) })}
                  />
                  <span className="w-28 text-right font-semibold">{fmtVnd(l.price * l.qty)}</span>
                  <button className="px-1 text-slate-400 hover:text-red-600" onClick={() => setLines(lines.filter((_, i) => i !== k))} aria-label={t('Xóa dòng')}>
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {canPrice && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('Giảm giá (đồng)')}>
              <Input type="number" min={0} step={1000} value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} />
            </Field>
            <Field label={t('Lý do giảm giá')}>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Field label={t('Phí kiểm tra nếu không sửa')}>
              <Input type="number" min={0} step={10000} value={fee} onChange={(e) => setFee(Math.max(0, Number(e.target.value) || 0))} />
            </Field>
          </div>
        )}
        <div className="text-right text-lg font-bold">
          {t('Tổng sau duyệt')}: {fmtVnd(Math.max(0, total - discount))}
        </div>
      </div>
    </Modal>
  );
}

function ApproveDialog({ job: j, onClose, onDone }: DlgProps) {
  const pending = j.lines.filter((l) => l.state === 'pending');
  const [ok, setOk] = useState<Record<string, boolean>>(() => Object.fromEntries(pending.map((l) => [l.id, true])));
  const [channel, setChannel] = useState<ApprovalChannel>('in_store');
  const [note, setNote] = useState('');
  const { busy, run } = useAct();
  const sum = pending.filter((l) => ok[l.id]).reduce((a, l) => a + l.amount, 0);
  const save = async () => {
    const r = await run(
      'a',
      () =>
        api.post<JobDto>(`/jobs/${j.id}/approve`, {
          from: 'quoted',
          approve: pending.filter((l) => ok[l.id]).map((l) => l.id),
          decline: pending.filter((l) => !ok[l.id]).map((l) => l.id),
          channel,
          note,
        }),
      t('Đã ghi nhận'),
    );
    if (r) {
      onDone(r);
      onClose();
    }
  };
  return (
    <Modal open onClose={onClose} title={t('Khách duyệt báo giá')} footer={<Foot onClose={onClose} onOk={() => void save()} busy={busy === 'a'} label={sum ? t('Khách đồng ý sửa') : t('Khách không sửa')} />}>
      <p className="mb-2 text-sm text-slate-600">{t('Bỏ chọn hạng mục khách không đồng ý. Không chọn hạng mục nào nghĩa là khách không sửa, thu phí kiểm tra.')}</p>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
        {pending.map((l) => (
          <li key={l.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
              <input type="checkbox" checked={!!ok[l.id]} onChange={(e) => setOk({ ...ok, [l.id]: e.target.checked })} />
              <span className="flex-1">{l.name}</span>
              <span className="font-semibold">{fmtVnd(l.amount)}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label={t('Khách xác nhận qua')}>
          <Select value={channel} onChange={(e) => setChannel(e.target.value as ApprovalChannel)}>
            {APPROVAL_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {t(APPROVAL_CHANNEL_LABELS[c])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Ghi chú')}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <div className="mt-3 text-right font-bold">
        {t('Duyệt')}: {fmtVnd(sum)}
      </div>
    </Modal>
  );
}

function PayLines({ value, onChange, total }: { value: { method: PayMethod; amount: number }[]; onChange: (v: { method: PayMethod; amount: number }[]) => void; total: number }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {PAY_METHODS.map((m) => (
          <Button key={m} size="sm" variant={value.length === 1 && value[0]!.method === m ? 'primary' : 'outline'} onClick={() => onChange([{ method: m, amount: total }])}>
            {t(PAY_METHOD_LABELS[m])}
          </Button>
        ))}
      </div>
      {value.map((p, k) => (
        <div key={k} className="flex items-center gap-2">
          <Select className="w-40" value={p.method} onChange={(e) => onChange(value.map((x, i) => (i === k ? { ...x, method: e.target.value as PayMethod } : x)))}>
            {PAY_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(PAY_METHOD_LABELS[m])}
              </option>
            ))}
          </Select>
          <Input type="number" min={0} step={1000} value={p.amount} onChange={(e) => onChange(value.map((x, i) => (i === k ? { ...x, amount: Math.max(0, Number(e.target.value) || 0) } : x)))} />
        </div>
      ))}
      {value.length < 3 && (
        <button className="text-sm text-brand-700" onClick={() => onChange([...value, { method: 'transfer', amount: Math.max(0, total - value.reduce((a, x) => a + x.amount, 0)) }])}>
          {t('+ Chia nhiều cách trả')}
        </button>
      )}
    </div>
  );
}

function DeliverDialog({ job: j, onClose, onDone }: DlgProps) {
  const left = Math.max(0, j.balance);
  const [pays, setPays] = useState<{ method: PayMethod; amount: number }[]>(left ? [{ method: 'cash', amount: left }] : []);
  const [receiverName, setName] = useState(j.customerName);
  const [receiverPhone, setPhone] = useState(j.customerPhone);
  const [oldParts, setOldParts] = useState(false);
  const [refundMethod, setRefund] = useState<PayMethod>('cash');
  const [key] = useState(newKey);
  const { busy, run } = useAct([['jobs'], ['job-counts'], ['cash'], ['payroll'], ['report']]);
  const transfer = pays.find((p) => p.method === 'transfer')?.amount ?? 0;
  const qr = useQuery({ queryKey: ['vietqr', transfer, j.code], queryFn: () => api.get<{ payload: string | null }>(`/vietqr?amount=${transfer}&code=${j.code}`), enabled: transfer > 0 });
  const paying = pays.reduce((a, p) => a + p.amount, 0);
  const save = async () => {
    const r = await run(
      'd',
      () => api.post<JobDto>(`/jobs/${j.id}/deliver`, { clientKey: key, from: 'ready', payments: pays.filter((p) => p.amount > 0), refundMethod, receiverName, receiverPhone, oldPartsReturned: oldParts }),
      t('Đã trả máy'),
    );
    if (r) {
      onDone(r);
      onClose();
      void printJob(r.id, 'delivery');
    }
  };
  return (
    <Modal open onClose={onClose} title={t('Trả máy {code}', { code: j.code })} footer={<Foot onClose={onClose} onOk={() => void save()} busy={busy === 'd'} label={t('Xác nhận trả máy')} disabled={paying !== left || !receiverName.trim()} />}>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2 text-sm">
          <Stat k={t('Phải trả')} v={fmtVnd(j.due)} />
          <Stat k={t('Đã thu')} v={fmtVnd(j.paid)} />
          <Stat k={j.balance >= 0 ? t('Còn phải thu') : t('Trả lại khách')} v={fmtVnd(Math.abs(j.balance))} strong />
        </div>
        {left > 0 && <PayLines value={pays} onChange={setPays} total={left} />}
        {j.balance < 0 && (
          <Field label={t('Trả lại tiền thừa bằng')}>
            <Select value={refundMethod} onChange={(e) => setRefund(e.target.value as PayMethod)}>
              {PAY_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t(PAY_METHOD_LABELS[m])}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {transfer > 0 && qr.data?.payload && (
          <div className="flex justify-center">
            <QrImage text={qr.data.payload} size={180} />
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('Người nhận máy')}>
            <Input value={receiverName} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t('Số điện thoại người nhận')}>
            <Input value={receiverPhone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        {j.lines.some((l) => l.kind === 'part' && l.state === 'approved') && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={oldParts} onChange={(e) => setOldParts(e.target.checked)} /> {t('Đã trả linh kiện cũ cho khách')}
          </label>
        )}
        <p className="text-xs text-slate-500">{t('Khách kiểm tra máy trước khi nhận. Trả máy xong: chốt tiền công thợ, tính hạn bảo hành, xóa mật khẩu máy đã lưu.')}</p>
      </div>
    </Modal>
  );
}

function PayDialog({ job: j, refund, onClose, onDone }: DlgProps & { refund: boolean }) {
  const [method, setMethod] = useState<PayMethod>('cash');
  const [amount, setAmount] = useState(refund ? 0 : Math.max(0, j.balance));
  const [note, setNote] = useState('');
  const [key] = useState(newKey);
  const { busy, run } = useAct([['jobs'], ['cash'], ['report']]);
  const save = async () => {
    const r = await run(
      'p',
      () => (refund ? api.post<JobDto>(`/jobs/${j.id}/refund`, { clientKey: key, method, amount, reason: note }) : api.post<JobDto>(`/jobs/${j.id}/payments`, { clientKey: key, method, amount, note })),
      t('Đã lưu'),
    );
    if (r) {
      onDone(r);
      onClose();
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={refund ? t('Hoàn tiền cho khách') : t('Thu cọc, thu trước')}
      footer={<Foot onClose={onClose} onOk={() => void save()} busy={busy === 'p'} label={refund ? t('Hoàn tiền') : t('Thu tiền')} disabled={!amount || (refund && !note.trim())} danger={refund} />}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Hình thức')}>
          <Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
            {PAY_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(PAY_METHOD_LABELS[m])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Số tiền')}>
          <Input type="number" min={0} step={1000} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} autoFocus />
        </Field>
        <Field label={refund ? t('Lý do hoàn tiền') : t('Ghi chú')} className="sm:col-span-2">
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      {refund && <p className="mt-2 text-xs text-slate-500">{t('Phiếu đã trả máy không sửa được nữa; hoàn tiền là chứng từ điều chỉnh liên kết với phiếu.')}</p>}
    </Modal>
  );
}

function CancelDialog({ job: j, onClose, onDone }: DlgProps) {
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState<PayMethod>('cash');
  const { busy, run } = useAct([['jobs'], ['job-counts'], ['parts'], ['cash']]);
  const save = async () => {
    const r = await run('c', () => api.post<JobDto>(`/jobs/${j.id}/cancel`, { reason, refundMethod: method }), t('Đã hủy phiếu'));
    if (r) {
      onDone(r);
      onClose();
    }
  };
  const issued = j.lines.some((l) => l.issuedQty > 0);
  return (
    <Modal open onClose={onClose} title={t('Hủy phiếu {code}', { code: j.code })} footer={<Foot onClose={onClose} onOk={() => void save()} busy={busy === 'c'} label={t('Hủy phiếu')} disabled={!reason.trim()} danger />}>
      <div className="space-y-3">
        {issued && <p className="text-sm text-amber-700">{t('Linh kiện đã xuất sẽ tự hoàn về kho.')}</p>}
        {j.paid > 0 && (
          <Field label={t('Hoàn lại {n} đã thu bằng', { n: fmtVnd(j.paid) })}>
            <Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
              {PAY_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t(PAY_METHOD_LABELS[m])}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={t('Lý do hủy')}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </Field>
      </div>
    </Modal>
  );
}

function EditDialog({ job: j, onClose, onDone }: DlgProps) {
  const [f, setF] = useState({
    customerName: j.customerName,
    customerPhone: j.customerPhone,
    deviceType: j.deviceType,
    brand: j.brand,
    model: j.model,
    imei: j.imei,
    condition: j.condition,
    accessories: j.accessories,
    issue: j.issue,
    intakeNote: j.intakeNote,
    promisedAt: j.promisedAt,
    estimate: j.estimate,
    reason: '',
  });
  const { busy, run } = useAct();
  const save = async () => {
    const r = await run('e', () => api.put<JobDto>(`/jobs/${j.id}`, f), t('Đã lưu'));
    if (r) {
      onDone(r);
      onClose();
    }
  };
  const S = (k: keyof typeof f) => ({ value: String(f[k] ?? ''), onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  return (
    <Modal open wide onClose={onClose} title={t('Sửa thông tin tiếp nhận')} footer={<Foot onClose={onClose} onOk={() => void save()} busy={busy === 'e'} label={t('Lưu')} disabled={!f.reason.trim()} />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Tên khách')}>
          <Input {...S('customerName')} />
        </Field>
        <Field label={t('Số điện thoại')}>
          <Input {...S('customerPhone')} />
        </Field>
        <Field label={t('Hãng')}>
          <Input {...S('brand')} />
        </Field>
        <Field label={t('Model')}>
          <Input {...S('model')} />
        </Field>
        <Field label="IMEI/Serial">
          <Input {...S('imei')} />
        </Field>
        <Field label={t('Hẹn trả')}>
          <Input type="datetime-local" value={toLocal(f.promisedAt)} onChange={(e) => setF({ ...f, promisedAt: fromLocal(e.target.value) })} />
        </Field>
        <Field label={t('Lỗi khách báo')} className="sm:col-span-2">
          <Textarea rows={2} {...S('issue')} />
        </Field>
        <Field label={t('Tình trạng')}>
          <Input {...S('condition')} />
        </Field>
        <Field label={t('Phụ kiện kèm')}>
          <Input {...S('accessories')} />
        </Field>
        <Field label={t('Lý do sửa')} className="sm:col-span-2">
          <Input {...S('reason')} />
        </Field>
      </div>
    </Modal>
  );
}

function PasscodeDialog({ job: j, onClose }: { job: JobDto; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const { busy, run } = useAct([]);
  useEffect(() => {
    if (!code) return;
    const tm = setTimeout(() => setCode(null), 30_000);
    return () => clearTimeout(tm);
  }, [code]);
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Mật khẩu máy')}
      footer={
        code ? undefined : (
          <Foot
            onClose={onClose}
            busy={busy === 'pw'}
            label={t('Xem mật khẩu')}
            disabled={!reason.trim()}
            onOk={async () => {
              const r = await run('pw', () => api.post<{ passcode: string }>(`/jobs/${j.id}/passcode`, { reason }));
              if (r) setCode(r.passcode);
            }}
          />
        )
      }
    >
      {code ? (
        <div className="text-center">
          <div className="font-mono text-3xl font-bold tracking-widest">{code}</div>
          <p className="mt-2 text-xs text-slate-500">{t('Tự ẩn sau 30 giây. Lần xem này đã ghi vào lịch sử phiếu.')}</p>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-600">{t('Mỗi lần xem được ghi lại: người xem, thời điểm, lý do. Mật khẩu tự xóa khi trả máy.')}</p>
          <Field label={t('Lý do xem')}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          </Field>
        </>
      )}
    </Modal>
  );
}

