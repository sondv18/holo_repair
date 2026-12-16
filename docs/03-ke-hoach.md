# 03 · Kế hoạch xây dựng — HOLO Repair

Nguyên tắc:
- **Dựng từ khuôn HOLO**: sao chép **HOLO Salon** (`D:/ai_code/salon_holoai`, anh em gần nhất: phiếu, thợ, tiền công, thu chi), giữ đăng nhập, phân quyền, i18n, giao diện sáng / tối và màu, launcher Windows, bộ cài, Docker, CI, sao lưu; bỏ xoay tua và phiếu dịch vụ một bước, thay bằng lõi **phiếu việc nhiều trạng thái**.
- **Mỗi giai đoạn kết thúc bằng một bản dùng được.**
- Quy tắc nghiệp vụ lấy theo mã trong `02-dac-ta.md`; test đặt tên theo mã (ví dụ `BR-19 phiếu bảo hành liên kết phiếu gốc`).
- Giấy phép và miễn trừ bắt buộc theo khuôn (mục 9 `KHUON-DU-AN.md`): `MIEN-TRU-TRACH-NHIEM.md`, `DIEU-KHOAN-BO-SUNG.md`, `SECURITY.md`, ô đồng ý ở màn Thiết lập lần đầu.
- Lõi phiếu việc là **khuôn** cho HOLO Laundry, Tailor, Maintenance, Cleaning: giữ trạng thái và bảng chuyển trong một chỗ (`JOB_FLOW`), nghiệp vụ trong `apps/server/src/app/jobs.ts`.

## Tên

| | Giá trị |
|---|---|
| Tên hiển thị | HOLO Repair |
| Tên kỹ thuật (exe, thư mục dữ liệu, registry, mutex) | `RepairHoloAI` |
| Repo | GitHub `sondv18/holo_repair` (thư mục máy `D:/ai_code/holo_repair`) |
| Thư mục dữ liệu Windows | `%LOCALAPPDATA%\RepairHoloAI\data` |
| Tiền tố biến môi trường | `RP_` (`RP_DATA_DIR`, `RP_WEB_DIR`, `RP_PORT`, `RP_MODE`, `RP_ALLOW_LAN`, `RP_PUBLIC_HOSTS`, `RP_SECRET`…) |
| Khóa localStorage | `rp.` (`rp.lang`, `rp.mode`, `rp.accent`, `rp.menu`, `rp.nav`) |
| Gói | `@repair/shared`, `@repair/web`, `@repair/server` |
| Cổng mặc định | 48020 |
| Cookie phiên | `rpsid` (`SESSION_COOKIE` trong `apps/server/src/http/app.ts`). Cookie không phân biệt cổng: mỗi bản sao **phải đổi tên cookie** riêng, nếu trùng thì các phần mềm HOLO chạy cùng 127.0.0.1 sẽ đăng xuất lẫn nhau |
| Ảnh Docker | `ghcr.io/sondv18/holo_repair` |

> Đã phát hành thì **không đổi tên kỹ thuật** (thư mục dữ liệu, exe, registry): máy đã cài sẽ mất dữ liệu. Chỉ đổi tên hiển thị.

## Giai đoạn 0 — Dựng khung (xong)

- Sao chép salon_holoai (bỏ `node_modules`, `release`, `.git`, dữ liệu) → đổi tên theo bảng trên.
- Bỏ xoay tua, phiếu dịch vụ, màn TV; giữ nhân viên, bảng giá, khách, thu chi, tiền công, cài đặt.
- Vai trò owner / manager / cashier (tiếp nhận, thu ngân) / tech (kỹ thuật viên) / storekeeper (thủ kho) và bảng quyền mục 9 của `02-dac-ta.md`.

**Xong khi:** typecheck, lint, test, build qua; đăng nhập được.

## Giai đoạn 1 — Lõi phiếu việc → bản 0.1 (xong)

| STT | Màn hình / phần | Quy tắc |
|---|---|---|
| 1 | Tiếp nhận máy (`/jobs/new`): khách, thiết bị, IMEI, lỗi, tình trạng, phụ kiện, ảnh, mật khẩu, hẹn trả, cọc, in biên nhận | BR-01 → BR-05, BR-17 |
| 2 | Danh sách phiếu (`/jobs`): lọc nhóm trạng thái và số đếm, trễ hẹn, theo thợ, tìm, Excel, tra bảo hành | BR-15, BR-19 |
| 3 | Chi tiết phiếu (`/jobs/:id`): thao tác theo trạng thái, báo giá, khách duyệt, phân thợ, xuất / hoàn kho, cọc, thu, hoàn tiền, trả máy, hủy, ảnh, lịch sử, ghi chú, xem mật khẩu | BR-06 → BR-14, BR-16 → BR-22, BR-24 |
| 4 | Bảng việc (`/board`) | BR-15 |
| 5 | Kho linh kiện (`/parts`): danh mục, nhập kho, kiểm kê, lịch sử | BR-11 → BR-13 |
| 6 | In biên nhận, báo giá, phiếu trả máy và bảo hành | |
| 7 | Tổng quan và báo cáo, Excel | BR-25 |
| 8 | Tiền công, chốt kỳ | TC-01 → TC-06, BR-23 |
| 9 | Khách hàng (lịch sử phiếu), nhân viên (kỹ thuật viên), thu chi, cài đặt (phí kiểm tra, bảo hành công, điều khoản biên nhận) | |
| 10 | Tiếng Anh đầy đủ, dữ liệu mẫu `scripts/demo.mjs` | |

**Xong khi:** typecheck, lint, test, build qua; chạy thử trên trình duyệt ở cổng 48020 với dữ liệu mẫu.

## Giai đoạn 2 — sau 0.1

- **Nhiều chi nhánh:** bảng `branches`, phiếu, kho, thu chi theo chi nhánh; tài khoản gắn chi nhánh; chuyển máy và linh kiện giữa chi nhánh.
- Nhắn tin (SMS / Zalo OA) báo khách: đã nhận máy, có báo giá, sửa xong; khách duyệt báo giá bằng đường dẫn.
- Trang tra cứu tình trạng sửa cho khách bằng mã phiếu và số điện thoại.
- Nhà cung cấp, phiếu nhập nhiều dòng, công nợ nhập hàng; linh kiện theo serial; hàng đổi trả nhà cung cấp.
- Nhắc máy để quá lâu chưa lấy; phí lưu kho.
- Gửi máy đi sửa ngoài (gia công) và nhận về.
- Bộ cài Windows và ảnh Docker bản 0.1 (dựng `launcher`, `installer`, đổi biểu tượng `launcher/assets/app.ico`).

## Chạy khi phát triển

```bash
export PATH="/d/ai_code/pos_local/.tools/node:$PATH"
pnpm install
pnpm dev                       # máy chủ + giao diện
pnpm typecheck && pnpm lint && pnpm test && pnpm build
# Chạy bản đã build với dữ liệu mẫu (thư mục dữ liệu trống):
RP_DATA_DIR=/tmp/rp RP_WEB_DIR=apps/web/dist node apps/server/dist/main.cjs
node scripts/demo.mjs http://127.0.0.1:48020 /tmp/rp/tai-khoan-mau.txt
```
