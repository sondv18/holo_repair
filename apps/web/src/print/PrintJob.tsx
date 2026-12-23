// SPDX-License-Identifier: GPL-3.0-or-later
// In khổ máy in nhiệt 80mm / 58mm: biên nhận tiếp nhận, báo giá, phiếu trả máy kèm bảo hành từng hạng mục.
import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { DEVICE_TYPE_LABELS, PASSCODE_MODE_LABELS, PAY_METHOD_LABELS, type JobDto, type ShopDto } from '@repair/shared';
import { api } from '../lib/api.ts';
import { autoPrint } from '../lib/print.ts';
import { t } from '../lib/i18n.ts';
import { fmtDateTime, fmtNum, loc } from '../lib/format.ts';
import { QrImage } from '../components/QrImage.tsx';

const Line = ({ l, r, b }: { l: string; r: string; b?: boolean }) => (
  <div className={`row ${b ? 'b' : ''}`}>
    <span>{l}</span>
    <span>{r}</span>
  </div>
);
const dt = (ms: number) => fmtDateTime(ms);
const d = (ms: number) => new Intl.DateTimeFormat(loc(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(ms);

export type PrintKind = 'receipt' | 'quote' | 'delivery';

export default function PrintJob() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const kind = (sp.get('kind') as PrintKind) || 'receipt';
  const shop = useQuery({ queryKey: ['shop'], queryFn: () => api.get<ShopDto>('/shop') });
  const jq = useQuery({ queryKey: ['job', id], queryFn: () => api.get<JobDto>(`/jobs/${id}`) });
  const ready = !!shop.data && !!jq.data;
  useEffect(() => {
    if (ready) autoPrint();
  }, [ready]);
  if (!shop.data || !jq.data) return null;
  const s = shop.data;
  const j = jq.data;
  const w = s.paperWidth === '58' ? 58 : 80;
  const approved = j.lines.filter((l) => l.state === 'approved');
  // Phiếu nhận có thể in lại sau khi khách đã trả thêm: tiền cọc chỉ tính các khoản cọc
  const deposit = j.payments.reduce((a, p) => a + (p.kind === 'deposit' ? p.amount : 0), 0);
  const shown = kind === 'quote' ? j.lines.filter((l) => l.state !== 'declined') : approved;
  const title = kind === 'receipt' ? t('BIÊN NHẬN MÁY') : kind === 'quote' ? t('BÁO GIÁ SỬA CHỮA') : t('PHIẾU TRẢ MÁY VÀ BẢO HÀNH');
  return (
    <div className="receipt" style={{ width: `${w - 6}mm` }}>
      <style>{`
        @page { size: ${w}mm auto; margin: 0; }
        html, body, #root { height: auto; background: #fff; }
        body { margin: 0; }
        .receipt { margin: 0 auto; padding: 2mm 3mm; font-family: Arial, 'Segoe UI', sans-serif; font-size: ${w === 58 ? 10 : 12}px; color: #000; line-height: 1.3; }
        .receipt .c { text-align: center; }
        .receipt .b { font-weight: bold; }
        .receipt .big { font-size: ${w === 58 ? 13 : 16}px; font-weight: bold; }
        .receipt .code { font-size: ${w === 58 ? 16 : 20}px; font-weight: bold; letter-spacing: 1px; }
        .receipt hr { border: 0; border-top: 1px dashed #000; margin: 4px 0; }
        .receipt .row { display: flex; justify-content: space-between; gap: 4px; }
        .receipt .muted { font-size: 0.9em; }
        @media screen { body { background: #e2e8f0; } .receipt { background: #fff; margin: 16px auto; box-shadow: 0 1px 4px rgba(0,0,0,.2); } }
      `}</style>
      <div className="c">
        <div className="big">{s.name}</div>
        {s.address && <div>{s.address}</div>}
        {s.phone && <div>{t('ĐT: {phone}', { phone: s.phone })}</div>}
      </div>
      <hr />
      <div className="c b">{title}</div>
      <div className="c code">{j.code}</div>
      {j.status === 'cancelled' && <div className="c b">{t('ĐÃ HỦY')}</div>}
      {j.warrantyOfCode && <div className="c">{t('Bảo hành cho phiếu {code}', { code: j.warrantyOfCode })}</div>}
      <div>{t('Ngày nhận')}: {dt(j.createdAt)}</div>
      <div>
        {t('Khách')}: <b>{j.customerName}</b> {j.customerPhone}
      </div>
      <hr />
      <div>
        {t('Thiết bị')}: <b>{`${j.brand} ${j.model}`.trim()}</b> ({t(DEVICE_TYPE_LABELS[j.deviceType])})
      </div>
      {j.imei && <div>IMEI/Serial: {j.imei}</div>}
      <div>
        {t('Lỗi khách báo')}: {j.issue}
      </div>
      {kind === 'receipt' && (
        <>
          {j.condition && (
            <div>
              {t('Tình trạng')}: {j.condition}
            </div>
          )}
          <div>
            {t('Phụ kiện kèm')}: {j.accessories || t('Không')}
          </div>
          <div>
            {t('Mật khẩu máy')}: {t(PASSCODE_MODE_LABELS[j.passcodeMode])}
          </div>
          {j.estimate > 0 && <Line l={t('Dự kiến chi phí')} r={fmtNum(j.estimate)} />}
          {j.promisedAt && <Line l={t('Hẹn trả')} r={dt(j.promisedAt)} b />}
          {deposit > 0 && <Line l={t('Đã đặt cọc')} r={fmtNum(deposit)} b />}
          {j.paid > 0 && j.paid !== deposit && <Line l={t('Tổng đã trả')} r={fmtNum(j.paid)} b />}
          <hr />
          {s.intakeTerms && <div className="muted">{s.intakeTerms}</div>}
          <div className="row" style={{ marginTop: 18 }}>
            <span className="c" style={{ flex: 1 }}>
              {t('Khách ký')}
            </span>
            <span className="c" style={{ flex: 1 }}>
              {t('Người nhận máy')}
            </span>
          </div>
          <div style={{ height: 36 }} />
        </>
      )}
      {kind !== 'receipt' && (
        <>
          {j.diagnosis && (
            <div>
              {t('Chẩn đoán')}: {j.diagnosis}
            </div>
          )}
          <hr />
          {shown.length === 0 && <Line l={t('Phí kiểm tra')} r={fmtNum(j.inspectionFee)} />}
          {shown.map((l) => (
            <div key={l.id}>
              <div className="b">
                {l.name}
                {l.underWarranty ? ` (${t('bảo hành')})` : ''}
              </div>
              <Line l={`${l.qty} × ${fmtNum(l.price)}`} r={fmtNum(l.amount)} />
              {kind === 'delivery' && l.warrantyUntil && <div className="muted">{t('Bảo hành đến {day}', { day: d(l.warrantyUntil) })}</div>}
              {kind === 'quote' && l.warrantyDays > 0 && <div className="muted">{t('Bảo hành {n} ngày', { n: l.warrantyDays })}</div>}
            </div>
          ))}
          <hr />
          {j.discount > 0 && <Line l={t('Giảm giá')} r={`-${fmtNum(j.discount)}`} />}
          <Line l={kind === 'quote' ? t('Tổng báo giá') : t('Tổng cộng')} r={fmtNum(kind === 'quote' ? Math.max(0, j.approvedAmount + j.pendingAmount - j.discount) : j.due)} b />
          {kind === 'delivery' && (
            <>
              {j.payments.map((p) => (
                <Line key={p.id} l={`${p.kind === 'refund' ? t('Hoàn lại') : p.kind === 'deposit' ? t('Đặt cọc') : t('Thanh toán')} (${t(PAY_METHOD_LABELS[p.method])})`} r={(p.kind === 'refund' ? '-' : '') + fmtNum(p.amount)} />
              ))}
              {j.oldPartsReturned && <div>{t('Đã trả linh kiện cũ cho khách')}</div>}
              <div>
                {t('Người nhận máy')}: {j.receiverName} {j.receiverPhone}
              </div>
              {j.deliveredAt && <div>{dt(j.deliveredAt)}</div>}
              <div className="muted">{t('Bảo hành chỉ áp dụng cho hạng mục ghi trên phiếu, không áp dụng khi máy rơi vỡ, vào nước hoặc bị can thiệp ở nơi khác. Mang theo phiếu này khi bảo hành.')}</div>
            </>
          )}
          {kind === 'quote' && <div className="muted">{t('Báo giá có hiệu lực khi khách đồng ý. Tiệm chỉ sửa các hạng mục khách đã duyệt.')}</div>}
        </>
      )}
      <hr />
      <div className="c" style={{ marginTop: 4 }}>
        <QrImage text={j.code} size={w === 58 ? 90 : 110} />
      </div>
      {s.receiptFooter && <div className="c">{s.receiptFooter}</div>}
      <div className="c muted">HOLO Repair</div>
    </div>
  );
}
