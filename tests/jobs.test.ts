// SPDX-License-Identifier: GPL-3.0-or-later
// Phiếu việc nhiều trạng thái (BR-01 đến BR-25), tiền công (TC-), kho linh kiện. Tên test theo mã quy tắc ở docs/02-dac-ta.md.
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Client, makeApp, setupOwner, type TestApp } from './helpers.ts';

let t: TestApp;
let owner: Client;
let cashier: Client;
let techAn: Client;
let keeper: Client;
let clock = 0;
const staff: Record<string, string> = {};
const svc: Record<string, string> = {};
const part: Record<string, string> = {};
const DAY = '2026-12-15';
const HOUR = 3_600_000;
const DAY_MS = 86_400_000;

const key = () => randomUUID();
const newJob = (c: Client, body: Record<string, unknown> = {}) =>
  c.req('POST', '/jobs', { clientKey: key(), customerName: 'Chị Lan', customerPhone: '0901 234 567', deviceType: 'phone', brand: 'Apple', model: 'iPhone 11', imei: '356789012345678', issue: 'Vỡ màn, cảm ứng loạn', ...body });
const ok = async (p: Promise<{ statusCode: number; body: string; json: () => any }>) => {
  const r = await p;
  if (r.statusCode >= 300) throw new Error(`${r.statusCode} ${r.body}`);
  return r.json();
};
const code = async (p: Promise<{ statusCode: number }>) => (await p).statusCode;

/** Báo giá chuẩn: thay màn (linh kiện) + công thay màn của An. */
const quoteStd = (c: Client, id: string, from = 'received', extra: Record<string, unknown> = {}) =>
  c.req('POST', `/jobs/${id}/quote`, {
    from,
    diagnosis: 'Màn vỡ, cáp ổn',
    lines: [
      { kind: 'part', partId: part.man, qty: 1 },
      { kind: 'labor', serviceId: svc.thayman, qty: 1 },
    ],
    ...extra,
  });
const approveAll = async (c: Client, id: string) => {
  const j = await owner.ok('GET', `/jobs/${id}`);
  const pending = j.lines.filter((l: any) => l.state === 'pending').map((l: any) => l.id);
  return c.req('POST', `/jobs/${id}/approve`, { from: 'quoted', approve: pending, channel: 'phone' });
};
const issueAll = async (c: Client, id: string) => {
  const j = await owner.ok('GET', `/jobs/${id}`);
  for (const l of j.lines.filter((x: any) => x.kind === 'part' && x.state === 'approved' && x.issuedQty < x.qty))
    await ok(c.req('POST', `/jobs/${id}/issue`, { clientKey: key(), lineId: l.id, qty: l.qty - l.issuedQty }));
};
const status = (c: Client, id: string, from: string, to: string, body: Record<string, unknown> = {}) => c.req('POST', `/jobs/${id}/status`, { from, to, ...body });
/** Đi trọn từ báo giá tới Chờ trả. */
const toReady = async (id: string) => {
  await ok(quoteStd(owner, id));
  await ok(approveAll(cashier, id));
  await issueAll(techAn, id);
  await ok(status(techAn, id, 'repairing', 'testing'));
  await ok(status(techAn, id, 'testing', 'ready'));
};
const deliver = (c: Client, id: string, payments: { method: string; amount: number }[], extra: Record<string, unknown> = {}) =>
  c.req('POST', `/jobs/${id}/deliver`, { clientKey: key(), from: 'ready', payments, receiverName: 'Chị Lan', ...extra });

beforeEach(async () => {
  clock = Date.UTC(2026, 11, 15, 2, 0, 0);
  t = await makeApp();
  (t.ctx.opts as { now?: () => number }).now = () => clock++;
  owner = await setupOwner(t.app);
  await owner.ok('PUT', '/shop', { name: 'Sửa Chữa Thử', timezone: 'Asia/Ho_Chi_Minh', inspectionFee: 50000 });
  const users: Record<string, string> = {};
  for (const [u, role] of [
    ['thungan', 'cashier'],
    ['thoan', 'tech'],
    ['thobinh', 'tech'],
    ['thukho', 'storekeeper'],
  ] as const)
    users[u] = (await owner.ok('POST', '/users', { username: u, fullName: u, role, password: 'matkhau123' })).id;
  staff.An = (await owner.ok('POST', '/staff', { name: 'An', userId: users.thoan })).id;
  staff.Binh = (await owner.ok('POST', '/staff', { name: 'Bình', userId: users.thobinh })).id;
  svc.thayman = (await owner.ok('POST', '/services', { name: 'Công thay màn', price: 200000, commissionKind: 'percent', commissionValue: 30, warrantyDays: 30 })).id;
  svc.vesinh = (await owner.ok('POST', '/services', { name: 'Vệ sinh máy', price: 100000, commissionKind: 'fixed', commissionValue: 20000, warrantyDays: 0 })).id;
  part.man = (await owner.ok('POST', '/parts', { sku: 'MAN-IP11', name: 'Màn iPhone 11', price: 1500000, minStock: 1, warrantyDays: 90 })).id;
  part.pin = (await owner.ok('POST', '/parts', { sku: 'PIN-IP11', name: 'Pin iPhone 11', price: 500000, minStock: 2, warrantyDays: 180 })).id;
  await owner.ok('POST', '/stock/in', { clientKey: key(), partId: part.man, qty: 3, unitCost: 1000000 });
  cashier = new Client(t.app);
  await cashier.login('thungan', 'matkhau123');
  techAn = new Client(t.app);
  await techAn.login('thoan', 'matkhau123');
  keeper = new Client(t.app);
  await keeper.login('thukho', 'matkhau123');
});
afterEach(async () => {
  await t.app.close();
});

describe('tiếp nhận', () => {
  it('BR-01 bắt buộc khách, model, lỗi; khách cũ nhận theo số điện thoại', async () => {
    expect(await code(newJob(cashier, { customerName: '', customerPhone: '' }))).toBe(422);
    expect(await code(newJob(cashier, { model: '' }))).toBe(422);
    expect(await code(newJob(cashier, { issue: '' }))).toBe(422);
    const a = (await ok(newJob(cashier))).job;
    const b = (await ok(newJob(cashier, { customerName: 'Lan', imei: '' }))).job;
    expect(a.customerId).toBe(b.customerId);
    expect(a.customerPhone).toBe('0901234567');
    expect(a.status).toBe('received');
    expect(a.inspectionFee).toBe(50000);
  });

  it('BR-01 cảnh báo IMEI đang có phiếu mở', async () => {
    await ok(newJob(cashier));
    const r = await ok(newJob(cashier));
    expect(r.warnings.join(' ')).toContain('SC-261215-001');
  });

  it('BR-02 mã phiếu theo ngày SC-yyMMdd-NNN', async () => {
    const a = (await ok(newJob(cashier))).job;
    const b = (await ok(newJob(cashier, { imei: '' }))).job;
    expect(a.code).toBe('SC-261215-001');
    expect(b.code).toBe('SC-261215-002');
  });

  it('BR-03 gửi lại cùng clientKey không tạo phiếu, không cọc hai lần', async () => {
    const body = { clientKey: key(), customerName: 'Minh', model: 'Galaxy A52', issue: 'Không lên nguồn', deposit: { method: 'cash', amount: 100000 } };
    const a = await ok(cashier.req('POST', '/jobs', body));
    const b = await ok(cashier.req('POST', '/jobs', body));
    expect(b.job.id).toBe(a.job.id);
    expect(b.job.paid).toBe(100000);
    expect((await owner.ok('GET', '/jobs?filter=all')).length).toBe(1);
  });

  it('BR-04 mật khẩu máy mã hóa, chỉ thợ được phân xem có lý do, xóa khi trả máy', async () => {
    expect(await code(newJob(cashier, { passcodeMode: 'stored' }))).toBe(422);
    const j = (await ok(newJob(cashier, { passcodeMode: 'stored', passcode: '271828' }))).job;
    expect(j.hasPasscode).toBe(true);
    expect(JSON.stringify(j)).not.toContain('271828');
    const raw = t.ctx.db.get<{ passcode_enc: string }>('SELECT passcode_enc FROM jobs WHERE id = ?', j.id)!;
    expect(raw.passcode_enc).not.toContain('271828');
    expect(await code(cashier.req('POST', `/jobs/${j.id}/passcode`, { reason: 'Kiểm tra' }))).toBe(403);
    expect(await code(techAn.req('POST', `/jobs/${j.id}/passcode`, { reason: 'Kiểm tra' }))).toBe(403);
    await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }));
    expect(await code(techAn.req('POST', `/jobs/${j.id}/passcode`, { reason: '' }))).toBe(422);
    expect((await ok(techAn.req('POST', `/jobs/${j.id}/passcode`, { reason: 'Test cảm ứng' }))).passcode).toBe('271828');
    const after = await owner.ok('GET', `/jobs/${j.id}`);
    expect(after.events.some((e: any) => e.kind === 'passcode_view' && e.note === 'Test cảm ứng')).toBe(true);
    await toReady(j.id);
    const d = await ok(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]));
    expect(d.hasPasscode).toBe(false);
  });

  it('BR-05 ảnh tình trạng: đúng định dạng, tối đa 8 ảnh, xem lại được', async () => {
    const j = (await ok(newJob(cashier))).job;
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    expect(await code(cashier.req('POST', `/jobs/${j.id}/photos`, { dataUrl: 'data:image/gif;base64,R0lGOD' }))).toBe(422);
    let last: any;
    for (let k = 0; k < 8; k++) last = await ok(cashier.req('POST', `/jobs/${j.id}/photos`, { dataUrl: png, caption: `Mặt ${k}` }));
    expect(last.photos.length).toBe(8);
    expect(await code(cashier.req('POST', `/jobs/${j.id}/photos`, { dataUrl: png }))).toBe(422);
    const img = await techAn.req('GET', `/jobs/${j.id}/photos/${last.photos[0].id}`);
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
  });
});

describe('trạng thái và lịch sử', () => {
  it('BR-06 chỉ chuyển theo bảng, sai trạng thái đang thấy thì báo xung đột', async () => {
    const j = (await ok(newJob(cashier))).job;
    expect(await code(status(techAn, j.id, 'received', 'testing'))).toBe(422);
    expect(await code(status(techAn, j.id, 'received', 'repairing'))).toBe(422);
    await ok(status(techAn, j.id, 'received', 'diagnosing'));
    // máy khác vẫn thấy "Đã nhận"
    expect(await code(status(techAn, j.id, 'received', 'diagnosing'))).toBe(409);
    expect(await code(quoteStd(owner, j.id, 'received'))).toBe(409);
    // chưa kiểm thử thì không sang Chờ trả (trừ khi báo không sửa được)
    await ok(quoteStd(owner, j.id, 'diagnosing'));
    await ok(approveAll(cashier, j.id));
    await issueAll(techAn, j.id);
    expect(await code(status(techAn, j.id, 'repairing', 'ready'))).toBe(422);
    expect(await code(cashier.req('POST', `/jobs/${j.id}/status`, { from: 'repairing', to: 'testing' }))).toBe(403);
  });

  it('BR-07 mọi thay đổi ghi lịch sử: người, thời điểm, từ → tới', async () => {
    const j = (await ok(newJob(cashier))).job;
    await ok(status(techAn, j.id, 'received', 'diagnosing', { note: 'Bắt đầu đo' }));
    await ok(owner.req('POST', `/jobs/${j.id}/notes`, { note: 'Khách gọi hỏi' }));
    const x = await owner.ok('GET', `/jobs/${j.id}`);
    expect(x.events.map((e: any) => e.kind)).toEqual(['create', 'status', 'note']);
    expect(x.events[1]).toMatchObject({ fromStatus: 'received', toStatus: 'diagnosing', note: 'Bắt đầu đo', by: 'thoan' });
    const edit = await ok(cashier.req('PUT', `/jobs/${j.id}`, { customerName: 'Chị Lan', customerPhone: '0901234567', model: 'iPhone 11 Pro', issue: 'Vỡ màn', reason: 'Ghi nhầm model' }));
    expect(edit.model).toBe('iPhone 11 Pro');
    expect(edit.events.at(-1)).toMatchObject({ kind: 'edit', note: 'Ghi nhầm model' });
    expect(await code(cashier.req('PUT', `/jobs/${j.id}`, { customerName: 'A', model: 'X', issue: 'Y', reason: '' }))).toBe(422);
  });

  it('BR-15 lọc phiếu quá hẹn chưa xong', async () => {
    const late = (await ok(newJob(cashier, { promisedAt: clock + HOUR }))).job;
    await ok(newJob(cashier, { imei: '', promisedAt: clock + 3 * DAY_MS }));
    clock += 2 * HOUR;
    const list = await owner.ok('GET', '/jobs?filter=overdue');
    expect(list.map((x: any) => x.id)).toEqual([late.id]);
    expect(list[0].overdue).toBe(true);
    expect((await owner.ok('GET', '/jobs/counts')).overdue).toBe(1);
  });

  it('tìm theo số điện thoại, IMEI, mã phiếu; lọc theo thợ; xuất Excel', async () => {
    const a = (await ok(newJob(cashier))).job;
    await ok(newJob(cashier, { customerName: 'Anh Tú', customerPhone: '0988000111', model: 'Dell XPS', deviceType: 'laptop', imei: 'SN-DX9' }));
    expect((await owner.ok('GET', '/jobs?q=234567')).map((x: any) => x.id)).toEqual([a.id]);
    expect((await owner.ok('GET', '/jobs?q=SN-DX9')).length).toBe(1);
    expect((await owner.ok('GET', `/jobs?q=${a.code}`)).length).toBe(1);
    await ok(owner.req('POST', `/jobs/${a.id}/assign`, { techStaffId: staff.An }));
    expect((await techAn.ok('GET', '/jobs?filter=mine')).map((x: any) => x.id)).toEqual([a.id]);
    const x = await owner.req('GET', '/jobs/export?filter=all');
    expect(x.statusCode).toBe(200);
    expect(x.headers['content-type']).toContain('spreadsheetml');
  });
});

describe('báo giá và duyệt', () => {
  it('BR-08 giá máy chủ tính; sửa giá cần quyền; công tự nhập phải có giá', async () => {
    const j = (await ok(newJob(cashier))).job;
    await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }));
    expect(await code(techAn.req('POST', `/jobs/${j.id}/quote`, { from: 'received', lines: [{ kind: 'part', partId: part.man, qty: 1, price: 900000 }] }))).toBe(403);
    expect(await code(techAn.req('POST', `/jobs/${j.id}/quote`, { from: 'received', lines: [{ kind: 'labor', name: 'Hàn chân sạc', qty: 1 }] }))).toBe(422);
    const q = await ok(
      techAn.req('POST', `/jobs/${j.id}/quote`, {
        from: 'received',
        lines: [
          { kind: 'part', partId: part.man, qty: 1 },
          { kind: 'labor', serviceId: svc.thayman, qty: 1 },
          { kind: 'labor', name: 'Hàn chân sạc', qty: 1, price: 150000 },
        ],
      }),
    );
    expect(q.status).toBe('quoted');
    expect(q.pendingAmount).toBe(1500000 + 200000 + 150000);
    expect(q.lines.find((l: any) => l.kind === 'labor').staffId).toBe(staff.An);
    expect(q.lines.find((l: any) => l.kind === 'part').warrantyDays).toBe(90);
  });

  it('BR-09 khách duyệt từng hạng mục; chưa duyệt thì không xuất linh kiện', async () => {
    const j = (await ok(newJob(cashier))).job;
    const q = await ok(quoteStd(owner, j.id));
    const [p, l] = q.lines;
    expect(await code(techAn.req('POST', `/jobs/${j.id}/issue`, { clientKey: key(), lineId: p.id, qty: 1 }))).toBe(422);
    expect(await code(cashier.req('POST', `/jobs/${j.id}/approve`, { from: 'quoted', approve: [p.id] }))).toBe(422);
    expect(await code(techAn.req('POST', `/jobs/${j.id}/approve`, { from: 'quoted', approve: [p.id], decline: [l.id] }))).toBe(403);
    const a = await ok(cashier.req('POST', `/jobs/${j.id}/approve`, { from: 'quoted', approve: [p.id], decline: [l.id], channel: 'phone', note: 'Khách tự lắp' }));
    expect(a.status).toBe('repairing');
    expect(a.approvedAmount).toBe(1500000);
    expect(a.due).toBe(1500000);
    expect(a.events.at(-1)).toMatchObject({ kind: 'approve', fromStatus: 'quoted', toStatus: 'repairing' });
  });

  it('BR-08 phát sinh: báo giá bổ sung, dòng đã duyệt giữ nguyên, chờ duyệt lại', async () => {
    const j = (await ok(newJob(cashier))).job;
    await toReady(j.id);
    await ok(status(techAn, j.id, 'ready', 'repairing', { note: 'Phát hiện pin phồng' }));
    const q2 = await ok(owner.req('POST', `/jobs/${j.id}/quote`, { from: 'repairing', diagnosis: 'Pin phồng', lines: [{ kind: 'part', partId: part.pin, qty: 1 }] }));
    expect(q2.quoteRound).toBe(2);
    expect(q2.status).toBe('quoted');
    expect(q2.lines.filter((l: any) => l.state === 'approved').length).toBe(2);
    // pin hết hàng: duyệt xong phải chờ linh kiện
    const a = await ok(approveAll(cashier, j.id));
    expect(a.status).toBe('waiting_parts');
    expect(a.approvedAmount).toBe(2200000);
  });

  it('BR-10 khách từ chối hết: chờ trả, không sửa, thu phí kiểm tra', async () => {
    const j = (await ok(newJob(cashier))).job;
    const q = await ok(quoteStd(owner, j.id));
    const d = await ok(cashier.req('POST', `/jobs/${j.id}/approve`, { from: 'quoted', decline: q.lines.map((l: any) => l.id) }));
    expect(d.status).toBe('ready');
    expect(d.result).toBe('not_repaired');
    expect(d.due).toBe(50000);
    expect(await code(deliver(cashier, j.id, [{ method: 'cash', amount: 1 }]))).toBe(422);
    const done = await ok(deliver(cashier, j.id, [{ method: 'cash', amount: 50000 }]));
    expect(done.status).toBe('delivered');
    expect(done.lines.every((l: any) => l.warrantyUntil === null)).toBe(true);
  });

  it('BR-10 không sửa được: phải hoàn linh kiện đã xuất trước', async () => {
    const j = (await ok(newJob(cashier))).job;
    await ok(quoteStd(owner, j.id));
    await ok(approveAll(cashier, j.id));
    await issueAll(techAn, j.id);
    expect(await code(status(techAn, j.id, 'repairing', 'ready', { notRepaired: true }))).toBe(422);
    const x = await owner.ok('GET', `/jobs/${j.id}`);
    const pl = x.lines.find((l: any) => l.kind === 'part');
    await ok(techAn.req('POST', `/jobs/${j.id}/return`, { lineId: pl.id, qty: 1, reason: 'Main chết, không lắp' }));
    const r = await ok(status(techAn, j.id, 'repairing', 'ready', { notRepaired: true, note: 'Main chết' }));
    expect(r.result).toBe('not_repaired');
    expect(r.due).toBe(50000);
    expect(r.lines.every((l: any) => l.state === 'declined')).toBe(true);
  });

  it('BR-21 giảm giá cần quyền và lý do, không quá tiền báo giá', async () => {
    const j = (await ok(newJob(cashier))).job;
    await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }));
    expect(await code(quoteStd(techAn, j.id, 'received', { discount: 100000, discountReason: 'Khách quen' }))).toBe(403);
    expect(await code(quoteStd(owner, j.id, 'received', { discount: 100000 }))).toBe(422);
    expect(await code(quoteStd(owner, j.id, 'received', { discount: 9000000, discountReason: 'x' }))).toBe(422);
    const q = await ok(quoteStd(owner, j.id, 'received', { discount: 100000, discountReason: 'Khách quen' }));
    expect(q.discount).toBe(100000);
    const a = await ok(approveAll(cashier, j.id));
    expect(a.due).toBe(1600000);
    expect(t.ctx.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'job.discount'")!.n).toBe(1);
  });
});

describe('linh kiện theo phiếu', () => {
  it('BR-11 xuất đúng dòng đã duyệt, không vượt số lượng, không âm kho, chốt giá vốn', async () => {
    const j = (await ok(newJob(cashier))).job;
    await ok(owner.req('POST', `/jobs/${j.id}/quote`, { from: 'received', lines: [{ kind: 'part', partId: part.man, qty: 4 }] }));
    const a = await ok(approveAll(cashier, j.id));
    expect(a.status).toBe('waiting_parts');
    const line = a.lines[0];
    expect(await code(techAn.req('POST', `/jobs/${j.id}/issue`, { clientKey: key(), lineId: line.id, qty: 4 }))).toBe(409);
    expect(await code(techAn.req('POST', `/jobs/${j.id}/issue`, { clientKey: key(), lineId: line.id, qty: 5 }))).toBe(422);
    const k = key();
    await ok(techAn.req('POST', `/jobs/${j.id}/issue`, { clientKey: k, lineId: line.id, qty: 3 }));
    // BR-03: gửi lại không xuất hai lần
    await ok(techAn.req('POST', `/jobs/${j.id}/issue`, { clientKey: k, lineId: line.id, qty: 3 }));
    const parts = await owner.ok('GET', '/parts');
    expect(parts.find((p: any) => p.id === part.man).stock).toBe(0);
    // nhập thêm rồi xuất nốt: tự chuyển Đang sửa
    await keeper.ok('POST', '/stock/in', { clientKey: key(), partId: part.man, qty: 2, unitCost: 1300000 });
    const done = await ok(keeper.req('POST', `/jobs/${j.id}/issue`, { clientKey: key(), lineId: line.id, qty: 1 }));
    expect(done.status).toBe('repairing');
    expect(done.lines[0].cost).toBe(3 * 1000000 + 1300000);
    expect(done.partsCost).toBe(4300000);
  });

  it('BR-12 BR-20 hoàn kho dòng đã xuất; hủy phiếu cần quyền, tự hoàn hết', async () => {
    const j = (await ok(newJob(cashier))).job;
    await ok(quoteStd(owner, j.id));
    await ok(approveAll(cashier, j.id));
    await issueAll(techAn, j.id);
    let stock = (await owner.ok('GET', '/parts')).find((p: any) => p.id === part.man).stock;
    expect(stock).toBe(2);
    expect(await code(cashier.req('POST', `/jobs/${j.id}/cancel`, { reason: 'Khách đổi ý' }))).toBe(403);
    const c = await ok(owner.req('POST', `/jobs/${j.id}/cancel`, { reason: 'Khách đổi ý' }));
    expect(c.status).toBe('cancelled');
    expect(c.lines[0].issuedQty).toBe(0);
    stock = (await owner.ok('GET', '/parts')).find((p: any) => p.id === part.man).stock;
    expect(stock).toBe(3);
    const moves = await keeper.ok('GET', `/stock/moves?part=${part.man}`);
    expect(moves.map((m: any) => m.kind)).toEqual(['return', 'issue', 'in']);
  });

  it('BR-13 giá vốn bình quân khi nhập; kiểm kê điều chỉnh có lý do', async () => {
    await keeper.ok('POST', '/stock/in', { clientKey: key(), partId: part.man, qty: 1, unitCost: 1400000 });
    let p = (await keeper.ok('GET', '/parts')).find((x: any) => x.id === part.man);
    expect(p.cost).toBe(1100000);
    expect(p.stock).toBe(4);
    expect(await code(keeper.req('POST', '/stock/adjust', { partId: part.man, counted: 3, reason: '' }))).toBe(422);
    p = await keeper.ok('POST', '/stock/adjust', { partId: part.man, counted: 3, reason: 'Kiểm kê thiếu 1' });
    expect(p.stock).toBe(3);
    // thợ không thấy giá vốn, không nhập kho
    expect((await techAn.ok('GET', '/parts')).find((x: any) => x.id === part.man).cost).toBe(0);
    expect(await code(techAn.req('POST', '/stock/in', { clientKey: key(), partId: part.man, qty: 1, unitCost: 1 }))).toBe(403);
  });
});

describe('phân thợ, trả máy, tiền', () => {
  it('BR-14 đổi thợ: dòng công chuyển theo, ghi lịch sử', async () => {
    const j = (await ok(newJob(cashier))).job;
    await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }));
    await ok(quoteStd(owner, j.id));
    const x = await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.Binh, note: 'An nghỉ ốm' }));
    expect(x.techStaffId).toBe(staff.Binh);
    expect(x.lines.find((l: any) => l.kind === 'labor').staffId).toBe(staff.Binh);
    expect(x.events.at(-1)).toMatchObject({ kind: 'assign', note: 'An nghỉ ốm' });
    expect(await code(techAn.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }))).toBe(403);
  });

  it('BR-16 BR-24 trả máy: thu đúng số còn lại, chốt hoa hồng, tính bảo hành, ghi trả linh kiện cũ; gửi lại không trả hai lần', async () => {
    const j = (await ok(newJob(cashier, { deposit: { method: 'cash', amount: 200000 } }))).job;
    await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }));
    await toReady(j.id);
    expect(await code(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]))).toBe(422);
    const k = key();
    const body = { clientKey: k, from: 'ready', payments: [{ method: 'transfer', amount: 1500000 }], receiverName: 'Chị Lan', oldPartsReturned: true };
    const d = await ok(cashier.req('POST', `/jobs/${j.id}/deliver`, body));
    expect(d.status).toBe('delivered');
    expect(d.due).toBe(1700000);
    expect(d.balance).toBe(0);
    expect(d.oldPartsReturned).toBe(true);
    const labor = d.lines.find((l: any) => l.kind === 'labor');
    const p = d.lines.find((l: any) => l.kind === 'part');
    expect(labor.commission).toBe(60000);
    expect(labor.warrantyUntil - d.deliveredAt).toBe(30 * DAY_MS);
    expect(p.warrantyUntil - d.deliveredAt).toBe(90 * DAY_MS);
    const again = await ok(cashier.req('POST', `/jobs/${j.id}/deliver`, body));
    expect(again.payments.length).toBe(2);
  });

  it('BR-17 cọc thu trước; hủy phiếu hoàn lại tiền đã thu', async () => {
    const j = (await ok(newJob(cashier, { deposit: { method: 'cash', amount: 300000 } }))).job;
    const k = key();
    await ok(cashier.req('POST', `/jobs/${j.id}/payments`, { clientKey: k, method: 'transfer', amount: 100000 }));
    const p = await ok(cashier.req('POST', `/jobs/${j.id}/payments`, { clientKey: k, method: 'transfer', amount: 100000 }));
    expect(p.paid).toBe(400000);
    const c = await ok(owner.req('POST', `/jobs/${j.id}/cancel`, { reason: 'Khách lấy lại máy', refundMethod: 'cash' }));
    expect(c.paid).toBe(0);
    expect(c.payments.at(-1)).toMatchObject({ kind: 'refund', amount: 400000 });
    const book = await owner.ok('GET', `/cash?day=${DAY}`);
    expect(book.ticketCash).toBe(300000 - 400000);
    expect(book.ticketTransfer).toBe(100000);
  });

  it('BR-16 khách trả trước dư thì hoàn tiền thừa khi trả máy', async () => {
    const j = (await ok(newJob(cashier, { deposit: { method: 'cash', amount: 100000 } }))).job;
    const q = await ok(quoteStd(owner, j.id));
    await ok(cashier.req('POST', `/jobs/${j.id}/approve`, { from: 'quoted', decline: q.lines.map((l: any) => l.id) }));
    const d = await ok(deliver(cashier, j.id, []));
    expect(d.due).toBe(50000);
    expect(d.paid).toBe(50000);
    expect(d.payments.at(-1)).toMatchObject({ kind: 'refund', amount: 50000 });
  });

  it('BR-18 phiếu đã trả không sửa; điều chỉnh bằng chứng từ hoàn tiền', async () => {
    const j = (await ok(newJob(cashier))).job;
    await toReady(j.id);
    await ok(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]));
    expect(await code(cashier.req('PUT', `/jobs/${j.id}`, { customerName: 'A', model: 'X', issue: 'Y', reason: 'z' }))).toBe(409);
    expect(await code(owner.req('POST', `/jobs/${j.id}/cancel`, { reason: 'x' }))).toBe(409);
    expect(await code(cashier.req('POST', `/jobs/${j.id}/refund`, { clientKey: key(), method: 'cash', amount: 100000, reason: 'Giảm cho khách' }))).toBe(403);
    expect(await code(owner.req('POST', `/jobs/${j.id}/refund`, { clientKey: key(), method: 'cash', amount: 9000000, reason: 'x' }))).toBe(422);
    const r = await ok(owner.req('POST', `/jobs/${j.id}/refund`, { clientKey: key(), method: 'cash', amount: 100000, reason: 'Giảm cho khách' }));
    expect(r.paid).toBe(1600000);
    expect(r.due).toBe(1700000);
    const rep = await owner.ok('GET', `/reports?from=${DAY}&to=${DAY}`);
    expect(rep.refunds).toBe(100000);
  });

  it('lãi gộp chỉ trừ tiền hoàn sau khi trả máy, không trừ cọc trả lại, tiền thừa', async () => {
    const gross = async () => (await owner.ok('GET', `/reports?from=${DAY}&to=${DAY}`)).grossProfit as number;
    const refund = (id: string, amount: number) => owner.req('POST', `/jobs/${id}/refund`, { clientKey: key(), method: 'cash', amount, reason: 'Trả lại khách' });
    // Hủy phiếu, trả lại cọc: chưa từng là doanh thu
    const a = (await ok(newJob(cashier, { deposit: { method: 'cash', amount: 200000 } }))).job;
    await ok(owner.req('POST', `/jobs/${a.id}/cancel`, { reason: 'Khách đổi ý', refundMethod: 'cash' }));
    expect(await gross()).toBe(0);
    // Hoàn bớt cọc trước khi trả máy: không giảm lãi
    const b = (await ok(newJob(cashier, { deposit: { method: 'cash', amount: 200000 } }))).job;
    await ok(refund(b.id, 200000));
    expect(await gross()).toBe(0);
    // Tiền thừa trả lại khi xong: lãi bằng đúng tiền phải trả
    const x = (await ok(newJob(cashier, { deposit: { method: 'cash', amount: 100000 } }))).job;
    const quote = await ok(quoteStd(owner, x.id));
    await ok(cashier.req('POST', `/jobs/${x.id}/approve`, { from: 'quoted', decline: quote.lines.map((l: any) => l.id) }));
    expect((await ok(deliver(cashier, x.id, []))).due).toBe(50000);
    expect(await gross()).toBe(50000);
    // Hoàn sau khi trả máy: giảm đúng số tiền hoàn
    await toReady(b.id);
    await ok(deliver(cashier, b.id, [{ method: 'cash', amount: 1700000 }]));
    const before = await gross();
    await ok(refund(b.id, 10000));
    expect(await gross()).toBe(before - 10000);
  });

  it('BR-19 phiếu bảo hành liên kết phiếu gốc: còn hạn miễn phí, hết hạn tính như thường', async () => {
    const j = (await ok(newJob(cashier))).job;
    await toReady(j.id);
    const orig = await ok(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]));
    const found = await cashier.ok('GET', '/warranty?q=356789012345678');
    expect(found.jobs[0].lines.every((l: any) => l.active)).toBe(true);
    clock += 10 * DAY_MS;
    const w = await ok(cashier.req('POST', '/jobs', { clientKey: key(), warrantyOf: orig.id, model: 'iPhone 11', issue: 'Màn lại sọc' }));
    expect(w.job.customerId).toBe(orig.customerId);
    expect(w.job.warrantyOfCode).toBe(orig.code);
    expect(w.job.inspectionFee).toBe(0);
    const pl = orig.lines.find((l: any) => l.kind === 'part');
    const ll = orig.lines.find((l: any) => l.kind === 'labor');
    const q = await ok(
      owner.req('POST', `/jobs/${w.job.id}/quote`, {
        from: 'received',
        lines: [
          { kind: 'part', partId: part.man, qty: 1, warrantyLineId: pl.id },
          { kind: 'labor', serviceId: svc.thayman, qty: 1, warrantyLineId: ll.id },
        ],
      }),
    );
    expect(q.lines.map((l: any) => [l.price, l.underWarranty])).toEqual([
      [0, true],
      [0, true],
    ]);
    expect((await owner.ok('GET', `/jobs/${orig.id}`)).warrantyJobs.length).toBe(1);
    // Duyệt dòng bảo hành giá 0 vẫn là sửa (không bị coi là khách từ chối), trả máy không thu tiền
    const a = await ok(approveAll(cashier, w.job.id));
    expect([a.status, a.result, a.due]).toEqual(['repairing', null, 0]);
    await issueAll(techAn, w.job.id);
    await ok(status(techAn, w.job.id, 'repairing', 'testing'));
    await ok(status(techAn, w.job.id, 'testing', 'ready'));
    expect((await ok(deliver(cashier, w.job.id, []))).result).toBe('repaired');
    // 40 ngày sau: công (30 ngày) hết hạn, màn (90 ngày) còn; phiên đăng nhập 30 ngày đã hết, đăng nhập lại
    clock += 30 * DAY_MS;
    await owner.login('owner', 'owner12345');
    await cashier.login('thungan', 'matkhau123');
    const w2 = await ok(cashier.req('POST', '/jobs', { clientKey: key(), warrantyOf: orig.id, model: 'iPhone 11', issue: 'Lại sọc' }));
    const q2 = await ok(
      owner.req('POST', `/jobs/${w2.job.id}/quote`, {
        from: 'received',
        lines: [
          { kind: 'part', partId: part.man, qty: 1, warrantyLineId: pl.id },
          { kind: 'labor', serviceId: svc.thayman, qty: 1, warrantyLineId: ll.id },
        ],
      }),
    );
    expect(q2.lines.map((l: any) => l.price)).toEqual([0, 200000]);
    expect(await code(cashier.req('POST', '/jobs', { clientKey: key(), warrantyOf: w2.job.id, model: 'x', issue: 'y' }))).toBe(422);
  });

  it('BR-22 TC-01 hoa hồng riêng của thợ ghi đè mức chung, chốt lúc trả máy', async () => {
    await owner.ok('PUT', `/staff/${staff.An}/rates`, { rates: [{ serviceId: svc.thayman, kind: 'percent', value: 50 }] });
    const j = (await ok(newJob(cashier))).job;
    await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }));
    await toReady(j.id);
    await ok(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]));
    await owner.ok('PUT', `/staff/${staff.An}/rates`, { rates: [] });
    const p = await owner.ok('GET', `/payroll?from=${DAY}&to=${DAY}`);
    const an = p.rows.find((r: any) => r.name === 'An');
    expect(an).toMatchObject({ jobs: 1, revenue: 200000, commission: 100000 });
    // thợ xem được tiền công của mình, không xem người khác
    const mine = await techAn.ok('GET', `/payroll?from=${DAY}&to=${DAY}`);
    expect(mine.rows.map((r: any) => r.name)).toEqual(['An']);
  });

  it('TC-06 kỳ tiền công đã chốt: không trả máy, không hoàn tiền vào ngày trong kỳ', async () => {
    const j = (await ok(newJob(cashier))).job;
    await toReady(j.id);
    await owner.ok('POST', '/payroll/periods', { from: '2026-12-01', to: '2026-12-31' });
    expect(await code(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]))).toBe(409);
    const periods = await owner.ok('GET', '/payroll/periods');
    await owner.ok('POST', `/payroll/periods/${periods[0].id}/reopen`, { reason: 'Trả máy cuối tháng' });
    await ok(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]));
  });

  it('TC-04 TC-05 thưởng, phạt, tạm ứng, lương cứng vào bảng tiền công', async () => {
    await owner.ok('POST', '/payroll/items', { staffId: staff.An, day: DAY, kind: 'bonus', amount: 50000 });
    await owner.ok('POST', '/payroll/items', { staffId: staff.An, day: DAY, kind: 'advance', amount: 20000 });
    const p = await owner.ok('GET', `/payroll?from=${DAY}&to=${DAY}`);
    expect(p.rows.find((r: any) => r.name === 'An').net).toBe(30000);
    expect((await owner.req('GET', `/payroll/export?from=${DAY}&to=${DAY}`)).statusCode).toBe(200);
  });
});

describe('báo cáo', () => {
  it('BR-25 doanh thu, giá vốn, lãi gộp, thời gian sửa, lỗi lặp, tồn thấp', async () => {
    const j = (await ok(newJob(cashier, { promisedAt: clock + 5 * HOUR }))).job;
    await ok(owner.req('POST', `/jobs/${j.id}/assign`, { techStaffId: staff.An }));
    clock += 2 * HOUR;
    await toReady(j.id);
    const d = await ok(deliver(cashier, j.id, [{ method: 'cash', amount: 1700000 }]));
    await ok(cashier.req('POST', '/jobs', { clientKey: key(), warrantyOf: d.id, model: 'iPhone 11', issue: 'Lỗi lại' }));
    const k = (await ok(newJob(cashier, { imei: '' }))).job;
    const q = await ok(quoteStd(owner, k.id));
    await ok(cashier.req('POST', `/jobs/${k.id}/approve`, { from: 'quoted', decline: q.lines.map((l: any) => l.id) }));
    await ok(deliver(cashier, k.id, [{ method: 'card', amount: 50000 }]));
    const r = await owner.ok('GET', `/reports?from=${DAY}&to=${DAY}`);
    expect(r).toMatchObject({
      received: 3,
      delivered: 2,
      notRepaired: 1,
      revenue: 1750000,
      laborRevenue: 200000,
      partsRevenue: 1500000,
      inspectionFees: 50000,
      partsCost: 1000000,
      grossProfit: 750000,
      warrantyJobs: 1,
      onTimeRate: 100,
    });
    expect(r.avgRepairHours).toBe(1); // (2 giờ + gần 0 giờ) / 2
    expect(r.byTech[0].avgHours).toBe(2);
    expect(r.byMethod).toMatchObject({ cash: 1700000, card: 50000 });
    expect(r.byTech[0]).toMatchObject({ name: 'An', jobs: 1, commission: 60000 });
    expect(r.repeatByModel[0]).toMatchObject({ model: 'Apple iPhone 11', warranty: 1 });
    expect(r.lowStock.map((x: any) => x.name)).toContain('Pin iPhone 11');
    expect(r.wip.received).toBe(1);
    expect((await owner.req('GET', `/reports/export?from=${DAY}&to=${DAY}`)).statusCode).toBe(200);
  });

  it('file Excel phiếu sửa ghi ngày nhận, giờ hẹn trả theo múi giờ của tiệm (không theo UTC)', async () => {
    clock = Date.UTC(2026, 11, 14, 20, 0, 0); // 03:00 sáng 15/12 giờ Việt Nam
    await ok(newJob(cashier, { promisedAt: Date.UTC(2026, 11, 15, 9, 30, 0) })); // 16:30 giờ Việt Nam
    const r = await owner.req('GET', '/jobs/export?filter=all');
    expect(r.statusCode).toBe(200);
    const ExcelJS = createRequire(new URL('../apps/server/package.json', import.meta.url))('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(r.rawPayload);
    const rows: string[] = [];
    wb.worksheets[0].eachRow((row: any) => rows.push(row.values.join('|')));
    expect(rows.join('\n')).toContain('2026-12-15');
    expect(rows.join('\n')).toContain('2026-12-15 16:30');
    expect(rows.join('\n')).not.toContain('2026-12-14');
  });
});
