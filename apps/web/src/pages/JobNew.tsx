// SPDX-License-Identifier: GPL-3.0-or-later
// Tiếp nhận máy (BR-01 đến BR-05): khách, thiết bị, IMEI/serial, tình trạng, phụ kiện, lỗi, mật khẩu, ảnh, hẹn trả, cọc.
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Camera, ShieldCheck } from 'lucide-react';
import {
  DEVICE_TYPE_LABELS,
  DEVICE_TYPES,
  PASSCODE_MODE_LABELS,
  PASSCODE_MODES,
  PAY_METHOD_LABELS,
  PAY_METHODS,
  type CustomerDto,
  type DeviceType,
  type JobCreateResultDto,
  type JobDto,
  type PasscodeMode,
  type PayMethod,
  type ShopDto,
  type StaffDto,
} from '@repair/shared';
import { api } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd, fromLocal, toLocal } from '../lib/format.ts';
import { toast, useApp } from '../lib/store.ts';
import { useAct } from '../lib/act.ts';
import { newKey } from '../lib/live.ts';
import { printJob } from '../lib/print.ts';
import { shrinkImage } from '../lib/image.ts';
import { Button, Card, Field, Input, PageHeader, Select, Textarea, cx } from '../components/ui.tsx';

// Gợi ý bấm nhanh; chỉ gọi t() lúc vẽ để đổi ngôn ngữ là đổi theo
const conditions = () => [t('Trầy nhẹ'), t('Trầy nhiều'), t('Nứt màn'), t('Vỡ lưng'), t('Cấn móp'), t('Vào nước'), t('Mất nguồn'), t('Ố màn')];
const accessories = () => [t('Sạc'), t('Cáp'), t('Ốp lưng'), t('Sim'), t('Thẻ nhớ'), t('Bút'), t('Túi chống sốc'), t('Hộp')];

export default function JobNew() {
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const warrantyOf = sp.get('warrantyOf');
  const can = useApp((s) => s.can);
  const shop = useQuery({ queryKey: ['shop'], queryFn: () => api.get<ShopDto>('/shop') });
  const staff = useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffDto[]>('/staff') });
  const orig = useQuery({ queryKey: ['job', warrantyOf], queryFn: () => api.get<JobDto>(`/jobs/${warrantyOf}`), enabled: !!warrantyOf });
  const [key] = useState(newKey);
  const [f, setF] = useState({
    customerId: null as string | null,
    customerName: '',
    customerPhone: '',
    deviceType: 'phone' as DeviceType,
    brand: '',
    model: '',
    imei: '',
    condition: '',
    accessories: '',
    issue: '',
    intakeNote: '',
    passcodeMode: 'none' as PasscodeMode,
    passcode: '',
    promisedAt: null as number | null,
    estimate: 0,
    techStaffId: '',
  });
  const [deposit, setDeposit] = useState<{ method: PayMethod; amount: number }>({ method: 'cash', amount: 0 });
  const [photos, setPhotos] = useState<string[]>([]);
  const [print, setPrint] = useState<boolean | null>(null);
  const { busy, run } = useAct([['jobs'], ['job-counts'], ['customers']]);
  const found = useQuery({
    queryKey: ['customers', f.customerPhone],
    queryFn: () => api.get<CustomerDto[]>(`/customers?q=${encodeURIComponent(f.customerPhone)}`),
    enabled: !warrantyOf && can('customer.manage') && f.customerPhone.replace(/\D/g, '').length >= 4 && !f.customerId,
  });
  const o = orig.data;
  if (o && !f.model) setF({ ...f, customerId: o.customerId, customerName: o.customerName, customerPhone: o.customerPhone, deviceType: o.deviceType, brand: o.brand, model: o.model, imei: o.imei });
  const toggle = (k: 'condition' | 'accessories', v: string) => {
    const list = f[k] ? f[k].split(', ').filter(Boolean) : [];
    const next = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
    setF({ ...f, [k]: next.join(', ') });
  };
  const autoPrint = print ?? shop.data?.autoPrint ?? false;
  const save = async () => {
    const r = await run('save', () =>
      api.post<JobCreateResultDto>('/jobs', {
        clientKey: key,
        ...f,
        techStaffId: f.techStaffId || null,
        warrantyOf,
        deposit: deposit.amount > 0 ? deposit : null,
      }),
    );
    if (!r) return;
    for (const w of r.warnings) toast(w, 'info');
    for (const p of photos) await api.post(`/jobs/${r.job.id}/photos`, { kind: 'intake', dataUrl: p }).catch(() => toast(t('Một ảnh chưa lưu được, thêm lại ở chi tiết phiếu'), 'error'));
    toast(t('Đã tiếp nhận {code}', { code: r.job.code }));
    if (autoPrint) void printJob(r.job.id, 'receipt');
    nav(`/jobs/${r.job.id}`, { replace: true });
  };
  const addPhotos = async (files: FileList | null) => {
    const out: string[] = [];
    for (const file of [...(files ?? [])].slice(0, 8 - photos.length)) out.push(await shrinkImage(file));
    setPhotos([...photos, ...out]);
  };
  const techs = (staff.data ?? []).filter((s) => s.isTech && s.active);
  const S = (k: 'customerName' | 'customerPhone' | 'brand' | 'model' | 'imei' | 'issue' | 'intakeNote' | 'passcode' | 'condition' | 'accessories') => ({
    value: f[k],
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value, ...(k === 'customerPhone' || k === 'customerName' ? { customerId: null } : {}) }),
  });
  const quick = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(days === 0 ? Math.min(d.getHours() + 3, 21) : 17, 0, 0, 0);
    setF({ ...f, promisedAt: d.getTime() });
  };
  return (
    <div className="space-y-4">
      <PageHeader
        title={warrantyOf ? t('Nhận máy bảo hành') : t('Tiếp nhận máy')}
        subtitle={o ? t('Bảo hành cho phiếu {code}', { code: o.code }) : t('Ghi đủ tình trạng lúc nhận để tránh tranh chấp khi trả máy.')}
        actions={
          <>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={autoPrint} onChange={(e) => setPrint(e.target.checked)} /> {t('In biên nhận')}
            </label>
            <Button data-tour="intake-save" onClick={() => void save()} loading={busy === 'save'} disabled={!f.model.trim() || !f.issue.trim() || (!f.customerName.trim() && !f.customerPhone.trim())}>
              {t('Lưu phiếu')}
            </Button>
          </>
        }
      />
      {o && (
        <div className="flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-800">
          <ShieldCheck size={16} />
          {o.lines
            .filter((l) => l.state === 'approved')
            .map((l) => `${l.name}: ${l.warrantyUntil && l.warrantyUntil >= Date.now() ? t('còn hạn đến {day}', { day: new Date(l.warrantyUntil).toLocaleDateString() }) : t('hết hạn')}`)
            .join(' · ') || t('Phiếu gốc không có hạng mục bảo hành')}
        </div>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div data-tour="intake-customer">
        <Card title={t('Khách hàng')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Số điện thoại')}>
              <Input {...S('customerPhone')} inputMode="tel" autoFocus={!warrantyOf} disabled={!!warrantyOf} />
            </Field>
            <Field label={t('Tên khách')}>
              <Input {...S('customerName')} disabled={!!warrantyOf} />
            </Field>
          </div>
          {found.data && found.data.length > 0 && (
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
              {found.data.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <button className="flex w-full gap-2 px-3 py-1.5 text-left hover:bg-slate-50" onClick={() => setF({ ...f, customerId: c.id, customerName: c.name, customerPhone: c.phone })}>
                    <span className="flex-1 font-medium">{c.name || t('(chưa có tên)')}</span>
                    <span className="text-slate-500">
                      {c.phone} · {t('{n} lần', { n: c.visits })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {f.customerId && !warrantyOf && <p className="mt-2 text-xs text-emerald-700">{t('Khách cũ: phiếu gắn vào hồ sơ có sẵn.')}</p>}
        </Card>

        </div>
        <div data-tour="intake-device">
        <Card title={t('Thiết bị')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Loại')}>
              <Select value={f.deviceType} onChange={(e) => setF({ ...f, deviceType: e.target.value as DeviceType })}>
                {DEVICE_TYPES.map((d) => (
                  <option key={d} value={d}>
                    {t(DEVICE_TYPE_LABELS[d])}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('Hãng')}>
              <Input {...S('brand')} list="brands" />
              <datalist id="brands">
                {['Apple', 'Samsung', 'Xiaomi', 'Oppo', 'Vivo', 'Dell', 'HP', 'Lenovo', 'Asus', 'Acer', 'MacBook'].map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </Field>
            <Field label={t('Model')}>
              <Input {...S('model')} placeholder="iPhone 13 Pro, ThinkPad T480…" />
            </Field>
            <Field label="IMEI/Serial" hint={t('Bấm *#06# trên điện thoại để xem IMEI')}>
              <Input {...S('imei')} />
            </Field>
          </div>
        </Card>

        </div>
        <div data-tour="intake-condition">
        <Card title={t('Lỗi và tình trạng')}>
          <div className="space-y-3">
            <Field label={t('Lỗi khách mô tả')}>
              <Textarea rows={2} {...S('issue')} />
            </Field>
            <Field label={t('Tình trạng bên ngoài')}>
              <Chips list={conditions()} value={f.condition} onToggle={(v) => toggle('condition', v)} />
              <Input className="mt-2" {...S('condition')} />
            </Field>
            <Field label={t('Phụ kiện khách để lại')}>
              <Chips list={accessories()} value={f.accessories} onToggle={(v) => toggle('accessories', v)} />
              <Input className="mt-2" {...S('accessories')} placeholder={t('Không có')} />
            </Field>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">{t('Ảnh tình trạng')}</span>
                {photos.length < 8 && (
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold hover:bg-slate-50">
                    <Camera size={14} /> {t('Chụp, chọn ảnh')}
                    <input type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => void addPhotos(e.target.files)} />
                  </label>
                )}
              </div>
              {photos.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {photos.map((p, k) => (
                    <button key={k} className="aspect-square overflow-hidden rounded-lg border border-slate-200" onClick={() => setPhotos(photos.filter((_, i) => i !== k))} title={t('Bấm để bỏ ảnh')}>
                      <img src={p} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>

        </div>
        <div data-tour="intake-promise">
        <Card title={t('Mật khẩu, hẹn trả, cọc')}>
          <div className="space-y-3">
            <Field label={t('Mật khẩu màn hình')} hint={t('Không lưu nếu không cần. Lưu thì mã hóa, chỉ thợ được phân xem có ghi lại, tự xóa khi trả máy.')}>
              <div className="flex flex-wrap gap-2">
                {PASSCODE_MODES.map((m) => (
                  <Button key={m} size="sm" variant={f.passcodeMode === m ? 'primary' : 'outline'} onClick={() => setF({ ...f, passcodeMode: m, passcode: m === 'stored' ? f.passcode : '' })}>
                    {t(PASSCODE_MODE_LABELS[m])}
                  </Button>
                ))}
              </div>
              {f.passcodeMode === 'stored' && <Input className="mt-2" type="password" autoComplete="off" {...S('passcode')} placeholder={t('Mật khẩu hoặc hình vẽ (ví dụ 1-5-9-6)')} />}
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('Hẹn trả')}>
                <Input type="datetime-local" value={toLocal(f.promisedAt)} onChange={(e) => setF({ ...f, promisedAt: fromLocal(e.target.value) })} />
                <div className="mt-1 flex gap-1">
                  {[
                    [0, t('Trong ngày')],
                    [1, t('Mai')],
                    [3, t('3 ngày')],
                  ].map(([d, l]) => (
                    <Button key={d} size="xs" variant="outline" onClick={() => quick(d as number)}>
                      {l}
                    </Button>
                  ))}
                </div>
              </Field>
              <Field label={t('Dự kiến chi phí (đồng)')}>
                <Input type="number" min={0} step={10000} value={f.estimate || ''} onChange={(e) => setF({ ...f, estimate: Math.max(0, Number(e.target.value) || 0) })} />
              </Field>
              {can('job.assign') && (
                <Field label={t('Kỹ thuật viên')}>
                  <Select value={f.techStaffId} onChange={(e) => setF({ ...f, techStaffId: e.target.value })}>
                    <option value="">{t('Phân sau')}</option>
                    {techs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {can('job.deliver') && (
                <Field label={t('Đặt cọc')}>
                  <div className="flex gap-2">
                    <Input type="number" min={0} step={10000} value={deposit.amount || ''} onChange={(e) => setDeposit({ ...deposit, amount: Math.max(0, Number(e.target.value) || 0) })} />
                    <Select className="w-36" value={deposit.method} onChange={(e) => setDeposit({ ...deposit, method: e.target.value as PayMethod })}>
                      {PAY_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {t(PAY_METHOD_LABELS[m])}
                        </option>
                      ))}
                    </Select>
                  </div>
                </Field>
              )}
            </div>
            <Field label={t('Ghi chú nội bộ')}>
              <Input {...S('intakeNote')} />
            </Field>
            {!warrantyOf && shop.data && shop.data.inspectionFee > 0 && (
              <p className="text-xs text-slate-500">{t('Báo khách: nếu không sửa, phí kiểm tra là {fee}.', { fee: fmtVnd(shop.data.inspectionFee) })}</p>
            )}
          </div>
        </Card>
        </div>
      </div>
    </div>
  );
}

function Chips({ list, value, onToggle }: { list: string[]; value: string; onToggle: (v: string) => void }) {
  const on = new Set(value.split(', ').filter(Boolean));
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onToggle(c)}
          className={cx('rounded-full border px-2.5 py-0.5 text-xs font-medium', on.has(c) ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400')}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
