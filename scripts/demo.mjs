// SPDX-License-Identifier: GPL-3.0-or-later
// Tạo dữ liệu mẫu cho máy thử (KHÔNG dùng cho tiệm thật): tài khoản, kỹ thuật viên, linh kiện, bảng giá công
// và các phiếu sửa ở đủ trạng thái. Máy chủ phải đang chạy và chưa thiết lập lần đầu.
//   node scripts/demo.mjs http://127.0.0.1:48020 <file-ghi-tai-khoan>
// Mật khẩu sinh ngẫu nhiên, chỉ ghi vào file chỉ định (không in ra màn hình); RP_DEMO_OWNER_PASSWORD đặt sẵn mật khẩu chủ tiệm khi thử.
import fs from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';

const [base = 'http://127.0.0.1:48020', outFile] = process.argv.slice(2);
if (!outFile) {
  console.error('Cách dùng: node scripts/demo.mjs <địa chỉ máy chủ> <file ghi tài khoản>');
  process.exit(1);
}
const pw = () => randomBytes(9).toString('base64url');

class Client {
  cookie = '';
  csrf = '';
  async login(username, password) {
    const r = await fetch(`${base}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
    if (!r.ok) throw new Error(`login ${username}: ${r.status} ${await r.text()}`);
    this.cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
    this.csrf = (await r.json()).csrfToken;
    return this;
  }
  async ok(method, url, body) {
    const r = await fetch(`${base}/api/v1${url}`, {
      method,
      headers: { cookie: this.cookie, 'x-csrf-token': this.csrf, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`${method} ${url} → ${r.status} ${await r.text()}`);
    return r.json();
  }
}

const st = await (await fetch(`${base}/api/v1/setup/status`)).json();
if (st.setup) {
  console.error('Máy chủ đã thiết lập rồi; dữ liệu mẫu chỉ chạy trên thư mục dữ liệu trống.');
  process.exit(1);
}
const acc = { owner: process.env.RP_DEMO_OWNER_PASSWORD || pw(), quanly: pw(), tiepnhan: pw(), ktv_an: pw(), ktv_binh: pw(), thukho: pw() };
let r = await fetch(`${base}/api/v1/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fullName: 'Chủ tiệm', username: 'owner', password: acc.owner }) });
if (!r.ok) throw new Error(`setup ${r.status} ${await r.text()}`);
fs.writeFileSync(
  outFile,
  `Tài khoản dữ liệu mẫu HOLO Repair (${base}) - chỉ dùng thử\n` + Object.entries(acc).map(([u, p]) => `${u}\t${p}`).join('\n') + '\n',
);

const owner = await new Client().login('owner', acc.owner);
await owner.ok('PUT', '/shop', {
  name: 'Sửa Chữa 68',
  address: '68 Trần Hưng Đạo, Q.1, TP.HCM',
  phone: '0909 686 868',
  timezone: 'Asia/Ho_Chi_Minh',
  inspectionFee: 50000,
  laborWarrantyDays: 30,
  intakeTerms: 'Quý khách vui lòng sao lưu dữ liệu trước khi giao máy; tiệm không chịu trách nhiệm dữ liệu trong máy. Máy để quá 30 ngày sau hẹn trả, tiệm không chịu trách nhiệm bảo quản.',
});
const users = {};
for (const [u, fullName, role] of [
  ['quanly', 'Trần Quản Lý', 'manager'],
  ['tiepnhan', 'Lê Tiếp Nhận', 'cashier'],
  ['ktv_an', 'Nguyễn Văn An', 'tech'],
  ['ktv_binh', 'Phạm Bình', 'tech'],
  ['thukho', 'Võ Thủ Kho', 'storekeeper'],
])
  users[u] = (await owner.ok('POST', '/users', { username: u, fullName, role, password: acc[u] })).id;
const staff = {
  an: (await owner.ok('POST', '/staff', { name: 'An', phone: '0901000001', userId: users.ktv_an, isTech: true })).id,
  binh: (await owner.ok('POST', '/staff', { name: 'Bình', phone: '0901000002', userId: users.ktv_binh, isTech: true })).id,
};
await owner.ok('POST', '/staff', { name: 'Tiếp Nhận', userId: users.tiepnhan, isTech: false });

const svc = {};
for (const [k, name, groupName, price, kind, value, days] of [
  ['thayman', 'Công thay màn hình', 'Điện thoại', 150000, 'percent', 30, 90],
  ['thaypin', 'Công thay pin', 'Điện thoại', 100000, 'percent', 30, 180],
  ['chanSac', 'Thay chân sạc', 'Điện thoại', 120000, 'percent', 30, 60],
  ['vesinh', 'Vệ sinh máy, tra keo tản nhiệt', 'Laptop', 200000, 'fixed', 50000, 0],
  ['caiWin', 'Cài Windows, phần mềm', 'Phần mềm', 150000, 'fixed', 40000, 7],
  ['suaMain', 'Sửa main, đóng chip', 'Laptop', 600000, 'percent', 35, 30],
])
  svc[k] = (await owner.ok('POST', '/services', { name, groupName, price, commissionKind: kind, commissionValue: value, warrantyDays: days })).id;

const part = {};
for (const [k, sku, name, price, , , min, days] of [
  ['man11', 'MH-IP11', 'Màn hình iPhone 11 zin', 1350000, 950000, 4, 2, 180],
  ['manA52', 'MH-A52', 'Màn hình Samsung A52 OLED', 1200000, 820000, 2, 1, 90],
  ['pin11', 'PIN-IP11', 'Pin iPhone 11 dung lượng chuẩn', 550000, 300000, 6, 3, 180],
  ['pinXR', 'PIN-IPXR', 'Pin iPhone XR', 500000, 280000, 1, 2, 180],
  ['sacC', 'CS-TYPEC', 'Cụm chân sạc Type-C', 180000, 60000, 10, 3, 60],
  ['ssd', 'SSD-512', 'SSD NVMe 512GB', 1100000, 780000, 3, 1, 365],
  ['ram8', 'RAM-8G', 'RAM DDR4 8GB laptop', 650000, 420000, 0, 2, 365],
])
  part[k] = (await owner.ok('POST', '/parts', { sku, name, price, minStock: min, warrantyDays: days })).id;
const keeper = await new Client().login('thukho', acc.thukho);
for (const [k, , , , cost, qty] of [
  ['man11', 0, 0, 0, 950000, 4],
  ['manA52', 0, 0, 0, 820000, 2],
  ['pin11', 0, 0, 0, 300000, 6],
  ['pinXR', 0, 0, 0, 280000, 1],
  ['sacC', 0, 0, 0, 60000, 10],
  ['ssd', 0, 0, 0, 780000, 3],
])
  await keeper.ok('POST', '/stock/in', { clientKey: randomUUID(), partId: part[k], qty, unitCost: cost, supplier: 'Linh kiện Phát Đạt' });

const desk = await new Client().login('tiepnhan', acc.tiepnhan);
const an = await new Client().login('ktv_an', acc.ktv_an);
const binh = await new Client().login('ktv_binh', acc.ktv_binh);
const H = 3_600_000;
const now = Date.now();
const job = async (body, c = body.techStaffId ? owner : desk) => (await c.ok('POST', '/jobs', { clientKey: randomUUID(), ...body })).job;
const quote = (c, j, from, lines, extra = {}) => c.ok('POST', `/jobs/${j.id}/quote`, { from, diagnosis: extra.diagnosis ?? '', lines, ...extra });
const approveAll = async (j, channel = 'phone') => {
  const d = await owner.ok('GET', `/jobs/${j.id}`);
  return desk.ok('POST', `/jobs/${j.id}/approve`, { from: 'quoted', approve: d.lines.filter((l) => l.state === 'pending').map((l) => l.id), channel });
};
const issueAll = async (c, j) => {
  const d = await owner.ok('GET', `/jobs/${j.id}`);
  for (const l of d.lines.filter((x) => x.kind === 'part' && x.state === 'approved' && x.issuedQty < x.qty))
    await c.ok('POST', `/jobs/${j.id}/issue`, { clientKey: randomUUID(), lineId: l.id, qty: l.qty - l.issuedQty });
};
const move = (c, j, from, to, extra = {}) => c.ok('POST', `/jobs/${j.id}/status`, { from, to, ...extra });

// 1. Đã trả máy, có bảo hành (thay màn iPhone 11)
const j1 = await job({ customerName: 'Chị Lan', customerPhone: '0912345678', brand: 'Apple', model: 'iPhone 11', imei: '356789012345671', issue: 'Rơi vỡ màn, cảm ứng loạn', condition: 'Nứt màn, Trầy nhẹ', accessories: 'Ốp lưng', passcodeMode: 'customer_unlocks', techStaffId: staff.an, deposit: { method: 'cash', amount: 200000 } });
await quote(an, j1, 'received', [{ kind: 'part', partId: part.man11 }, { kind: 'labor', serviceId: svc.thayman }], { diagnosis: 'Vỡ màn, cáp màn ổn, face ID hoạt động' });
await approveAll(j1, 'in_store');
await issueAll(an, j1);
await move(an, j1, 'repairing', 'testing');
await move(an, j1, 'testing', 'ready');
await desk.ok('POST', `/jobs/${j1.id}/deliver`, { clientKey: randomUUID(), from: 'ready', payments: [{ method: 'transfer', amount: 1300000 }], receiverName: 'Chị Lan', oldPartsReturned: true });

// 2. Đã trả máy laptop vệ sinh + SSD
const j2 = await job({ customerName: 'Anh Tuấn', customerPhone: '0987654321', deviceType: 'laptop', brand: 'Dell', model: 'Inspiron 15 5510', imei: 'SN7HX2K93', issue: 'Máy nóng, chạy chậm', accessories: 'Sạc', techStaffId: staff.binh });
await quote(binh, j2, 'received', [{ kind: 'labor', serviceId: svc.vesinh }, { kind: 'part', partId: part.ssd }, { kind: 'labor', serviceId: svc.caiWin }], { diagnosis: 'Quạt bám bụi, ổ HDD chậm, đề xuất thay SSD' });
await approveAll(j2);
await issueAll(binh, j2);
await move(binh, j2, 'repairing', 'testing');
await move(binh, j2, 'testing', 'ready');
await desk.ok('POST', `/jobs/${j2.id}/deliver`, { clientKey: randomUUID(), from: 'ready', payments: [{ method: 'cash', amount: 1450000 }], receiverName: 'Anh Tuấn' });

// 3. Chờ khách duyệt (Samsung A52)
const j3 = await job({ customerName: 'Cô Hoa', customerPhone: '0903111222', brand: 'Samsung', model: 'Galaxy A52', imei: '351234567890123', issue: 'Sọc màn, không cảm ứng', condition: 'Cấn móp', passcodeMode: 'stored', passcode: '1-5-9-6', promisedAt: now + 24 * H, techStaffId: staff.an });
await quote(an, j3, 'received', [{ kind: 'part', partId: part.manA52 }, { kind: 'labor', serviceId: svc.thayman }], { diagnosis: 'Màn OLED hỏng, cần thay' });

// 4. Đang sửa (pin iPhone XR)
const j4 = await job({ customerName: 'Bạn Minh', customerPhone: '0938000111', brand: 'Apple', model: 'iPhone XR', issue: 'Pin tụt nhanh, sập nguồn', promisedAt: now + 3 * H, techStaffId: staff.binh });
await quote(binh, j4, 'received', [{ kind: 'part', partId: part.pinXR }, { kind: 'labor', serviceId: svc.thaypin }]);
await approveAll(j4);
await issueAll(binh, j4);

// 5. Chờ linh kiện (RAM hết hàng)
const j5 = await job({ customerName: 'Chị Thảo', customerPhone: '0977222333', deviceType: 'laptop', brand: 'Asus', model: 'Vivobook 14', issue: 'Muốn nâng RAM, máy hay treo', accessories: 'Sạc, Túi chống sốc', promisedAt: now - 5 * H, techStaffId: staff.an });
await quote(an, j5, 'received', [{ kind: 'part', partId: part.ram8 }, { kind: 'labor', name: 'Công lắp RAM', price: 50000 }]);
await approveAll(j5);

// 6. Đang kiểm tra, trễ hẹn
const j6 = await job({ customerName: 'Anh Phúc', customerPhone: '0918777666', brand: 'Xiaomi', model: 'Redmi Note 10', issue: 'Không sạc được', promisedAt: now - 2 * H, techStaffId: staff.an });
await move(an, j6, 'received', 'diagnosing');

// 7. Mới nhận, chưa phân thợ
await job({ customerName: 'Chị Ngọc', customerPhone: '0909555444', deviceType: 'tablet', brand: 'Apple', model: 'iPad Gen 9', issue: 'Không lên nguồn', condition: 'Trầy nhiều', accessories: 'Sạc, Cáp', promisedAt: now + 48 * H });

// 8. Chờ trả: khách không sửa, thu phí kiểm tra
const j8 = await job({ customerName: 'Ông Sáu', customerPhone: '0283999888', deviceType: 'other', brand: 'Sony', model: 'Loa SRS-XB13', issue: 'Không kết nối bluetooth', techStaffId: staff.binh });
await quote(binh, j8, 'received', [{ kind: 'labor', serviceId: svc.suaMain }], { diagnosis: 'Hỏng chip bluetooth, chi phí cao' });
await desk.ok('POST', `/jobs/${j8.id}/approve`, { from: 'quoted', approve: [], decline: (await owner.ok('GET', `/jobs/${j8.id}`)).lines.map((l) => l.id), channel: 'phone', note: 'Khách thấy đắt, lấy máy về' });

// 9. Phiếu bảo hành của phiếu 1, đang kiểm thử
const j9 = await job({ customerName: 'Chị Lan', customerPhone: '0912345678', brand: 'Apple', model: 'iPhone 11', imei: '356789012345671', issue: 'Màn thay hôm trước bị chảy mực góc', warrantyOf: j1.id, techStaffId: staff.an });
const orig = await owner.ok('GET', `/jobs/${j1.id}`);
const manLine = orig.lines.find((l) => l.kind === 'part');
await quote(an, j9, 'received', [{ kind: 'part', partId: part.man11, warrantyLineId: manLine.id }], { diagnosis: 'Lỗi màn, đổi màn bảo hành' });
await approveAll(j9, 'in_store');
await issueAll(an, j9);
await move(an, j9, 'repairing', 'testing');

// 10. Phiếu hủy
const j10 = await job({ customerName: 'Anh Khoa', customerPhone: '0966111000', brand: 'Oppo', model: 'Reno 5', issue: 'Thay pin' });
await desk.ok('POST', `/jobs/${j10.id}/cancel`, { from: 'received', reason: 'Khách đổi ý, lấy máy về ngay', refundMethod: 'cash' }).catch(() => owner.ok('POST', `/jobs/${j10.id}/cancel`, { from: 'received', reason: 'Khách đổi ý, lấy máy về ngay', refundMethod: 'cash' }));

await owner.ok('POST', '/cash/entries', { kind: 'out', category: 'Mặt bằng', amount: 3000000, note: 'Tiền thuê tháng 12' }).catch(() => undefined);
console.log('Đã tạo dữ liệu mẫu: 10 phiếu, 7 linh kiện, 6 công việc, 6 tài khoản. Tài khoản ghi ở file chỉ định.');
