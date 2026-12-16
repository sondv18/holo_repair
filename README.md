# HOLO Repair

Phần mềm quản lý tiệm sửa điện thoại, máy tính, đồ điện tử: **phiếu sửa nhiều trạng thái** từ lúc nhận máy đến lúc trả máy, báo giá cho khách duyệt từng hạng mục, kho linh kiện xuất theo phiếu, bảo hành theo phiếu, tiền công kỹ thuật viên, thu chi, báo cáo. Chạy trên máy Windows không cần mạng (điện thoại, máy tính bảng trong tiệm vào qua Wi-Fi) hoặc trên VPS gắn tên miền.

Giấy phép: GPL-3.0-or-later. Cùng khuôn với HOLO POS, HOLO Salon và HOLO Content.

## Cách tiệm dùng

```
Tiếp nhận → Kiểm tra → Báo giá → Khách duyệt → (Chờ linh kiện) → Đang sửa → Kiểm thử → Chờ trả → Trả máy, thu tiền
```

Quy tắc nghiệp vụ: [docs/02-dac-ta.md](docs/02-dac-ta.md). Kế hoạch các giai đoạn: [docs/03-ke-hoach.md](docs/03-ke-hoach.md).

## Trạng thái

Bản 0.1.0: tiếp nhận máy (IMEI/serial, tình trạng, phụ kiện, ảnh, mật khẩu máy mã hóa và tự xóa, hẹn trả, cọc, in biên nhận có QR), báo giá linh kiện và công, khách duyệt từng hạng mục, phát sinh, phí kiểm tra khi không sửa, phân thợ, xuất / hoàn linh kiện theo phiếu, giá vốn bình quân, nhập kho, kiểm kê, bảng việc, trễ hẹn, trả máy có xác nhận (nhiều cách trả, VietQR), bảo hành theo hạng mục và phiếu bảo hành liên kết phiếu gốc, hủy và hoàn tiền bằng chứng từ, lịch sử phiếu, tiền công kỹ thuật viên (hoa hồng, lương cứng, thưởng, phạt, tạm ứng, chốt kỳ), khách hàng, thu chi, báo cáo và Excel, 5 vai trò, sáng/tối, tiếng Việt/English.

## Chạy khi phát triển

Cần Node 26 và pnpm 10.

```bash
pnpm install
pnpm dev          # máy chủ :48020 (tsx watch) + giao diện Vite :5180
pnpm typecheck && pnpm lint && pnpm test
pnpm build        # apps/web/dist + apps/server/dist/main.cjs
```

Chạy bản đã build:

```bash
RP_WEB_DIR=apps/web/dist node apps/server/dist/main.cjs
```

Mở trình duyệt tại địa chỉ máy chủ in ra, tạo tài khoản chủ tiệm. Dữ liệu mẫu để thử (thư mục dữ liệu trống): `node scripts/demo.mjs http://127.0.0.1:48020 <file ghi tài khoản>`.

## Cài trên VPS

```bash
curl -fsSL https://raw.githubusercontent.com/sondv18/holo_repair/main/deploy/install.sh -o install.sh
sudo bash install.sh
```

Docker + Caddy (HTTPS tự động), sao lưu hằng ngày. Chi tiết: [docs/04-cai-dat-vps.md](docs/04-cai-dat-vps.md).

## Biến môi trường

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `RP_DATA_DIR` | Thư mục dữ liệu (`repair.db`, `secret.key`, log) | `%LOCALAPPDATA%\RepairHoloAI\data` hoặc `~/.local/share/RepairHoloAI/data` |
| `RP_PORT` | Cổng | 48020 (chế độ máy tự tìm cổng trống) |
| `RP_WEB_DIR` | Thư mục giao diện đã build | — |
| `RP_SECRET` | Chuỗi bí mật để mã hóa thông tin nhạy cảm (nên đặt trên VPS); nếu trống tự sinh `secret.key` | — |
| `RP_MODE` | `desktop` hoặc `server` (VPS) | desktop |
| `RP_PUBLIC_HOSTS` | Tên miền được phép (chế độ server) | — |
| `RP_SETUP_TOKEN` | Mã bắt buộc khi tạo tài khoản chủ trên VPS | sinh ngẫu nhiên, in ra log và file `setup-token.txt` |
| `RP_HOST`, `RP_ALLOW_LAN` | Địa chỉ lắng nghe (server); cho máy khác trong LAN truy cập (desktop) | 127.0.0.1 ở desktop, 0.0.0.0 ở server |
| `RP_SECURE_COOKIE`, `RP_TRUST_PROXY` | Cookie chỉ qua HTTPS; IP proxy tin cậy (sau Caddy/Nginx) | 1; loopback,uniquelocal |
| `RP_BACKUP_DIR`, `RP_BACKUP_KEEP` | Thư mục sao lưu hằng ngày; số bản giữ lại | `<dữ liệu>/backups`; 14 |

## Cấu trúc

```
apps/server     Fastify 5 + node:sqlite, API /api/v1
apps/web        React 19 + Vite + Tailwind 4 + TanStack Query
packages/shared Kiểu dữ liệu, Zod, vai trò/quyền, bản dịch
tests           Test API bằng vitest
docs            Mô tả, đặc tả, kế hoạch
```

Tài liệu chi tiết: [docs/README.md](docs/README.md).

## Miễn trừ trách nhiệm, điều khoản bổ sung, bảo mật

HOLO Repair được cung cấp **nguyên trạng, không có bảo hành**. Tác giả chỉ chịu trách nhiệm về bản phát hành chính thức tại kho mã này; **bản do người khác sửa đổi, đóng gói lại hoặc tải từ nguồn khác thuộc trách nhiệm của người sửa đổi, phân phối**, kể cả lỗi bảo mật do họ gây ra.

- [MIEN-TRU-TRACH-NHIEM.md](MIEN-TRU-TRACH-NHIEM.md): miễn trừ trách nhiệm (tiếng Việt, có tóm tắt tiếng Anh).
- [DIEU-KHOAN-BO-SUNG.md](DIEU-KHOAN-BO-SUNG.md): điều khoản bổ sung theo Điều 7 GPL-3 (bản sửa đổi phải ghi rõ, không dùng tên và thương hiệu HOLO, bồi hoàn).
- [SECURITY.md](SECURITY.md): cơ chế bảo mật và cách báo lỗ hổng (báo riêng, không mở issue công khai).

The additional terms under GPLv3 section 7 in `DIEU-KHOAN-BO-SUNG.md` apply to this program and all modified versions.
