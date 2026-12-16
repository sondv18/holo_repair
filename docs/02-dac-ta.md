# 02 · Đặc tả nghiệp vụ và kỹ thuật — HOLO Repair

Tiền lưu **số nguyên đồng**. Thời gian lưu **mili-giây UTC**; "ngày" của phiếu, của khoản thu và của kỳ tiền công tính theo múi giờ của tiệm trong Cài đặt. Máy chủ luôn tự tính lại tiền (không tin giá do giao diện gửi lên). Test đặt tên theo mã quy tắc (`tests/jobs.test.ts`, `tests/api.test.ts`).

---

## 1. Quy trình nghiệp vụ

```
                       ┌──────────── khách không sửa / không sửa được (BR-10) ───────────┐
                       │                                                                  ▼
Đã nhận → Đang kiểm tra → Chờ khách duyệt → Chờ linh kiện ⇄ Đang sửa ⇄ Kiểm thử → Chờ trả → Đã trả
   │            │              ▲    (báo giá)      (thiếu kho)                         │
   │            └── báo giá ───┘                  phát sinh: báo giá bổ sung ──────────┘ (quay lại Chờ khách duyệt)
   └── mọi trạng thái chưa trả: Hủy (BR-20)
```

| Trạng thái (`status`) | Nghĩa |
|---|---|
| `received` Đã nhận | Vừa tiếp nhận, chưa ai kiểm tra |
| `diagnosing` Đang kiểm tra | Kỹ thuật viên đang chẩn đoán |
| `quoted` Chờ khách duyệt | Có hạng mục chờ khách đồng ý |
| `waiting_parts` Chờ linh kiện | Khách đã duyệt, kho chưa đủ linh kiện |
| `repairing` Đang sửa | |
| `testing` Kiểm thử | Sửa xong, đang thử lại máy |
| `ready` Chờ trả | Sẵn sàng trả máy (đã sửa, hoặc không sửa: `result = not_repaired`) |
| `delivered` Đã trả | Đã giao máy, thu tiền, chốt bảo hành và tiền công. Không sửa được nữa |
| `cancelled` Đã hủy | Hủy trước khi trả máy |

Bảng chuyển trạng thái bằng tay (`JOB_FLOW`, `packages/shared/src/repair.ts`): `received → diagnosing, ready`; `diagnosing → ready`; `waiting_parts → repairing, ready`; `repairing → testing, waiting_parts, ready`; `testing → ready, repairing`; `ready → repairing`. Các bước khác chỉ đi qua thao tác riêng: Lập báo giá (→ `quoted`), Ghi nhận khách duyệt (→ `repairing` / `waiting_parts` / `ready`), Trả máy (→ `delivered`), Hủy (→ `cancelled`). Chuyển sang `ready` từ trạng thái khác `testing` chỉ được khi báo **không sửa được**.

## 2. Quy tắc nghiệp vụ (BR)

### 2.1. Tiếp nhận

| Mã | Quy tắc |
|---|---|
| BR-01 | Phiếu bắt buộc có khách (tên hoặc số điện thoại), model và lỗi khách mô tả. Số điện thoại đã có thì gắn vào khách cũ. Ghi loại máy, hãng, IMEI/serial, tình trạng bên ngoài, phụ kiện để lại, ghi chú, chi phí dự kiến, hẹn trả. IMEI đang có phiếu mở thì **cảnh báo** (không chặn) |
| BR-02 | Mã phiếu theo ngày của tiệm: `SC-yyMMdd-NNN`, tăng dần trong ngày, không trùng |
| BR-03 | Mọi thao tác tạo chứng từ (tạo phiếu, cọc, thu tiền, xuất kho, nhập kho, trả máy) mang `clientKey`; gửi lại cùng khóa (bấm hai lần, mạng chập chờn) trả về kết quả cũ, không tạo thêm |
| BR-04 | Mật khẩu máy: ba cách `none` (không cần), `customer_unlocks` (khách tự mở khi cần), `stored` (lưu). Chỉ lưu khi chọn `stored`, mã hóa AES-256-GCM bằng khóa bí mật riêng của máy chủ, không bao giờ trả về trong danh sách hay chi tiết phiếu. Xem phải có quyền `job.passcode`, kỹ thuật viên chỉ xem phiếu được phân cho mình, phải nhập lý do, mỗi lần xem ghi lịch sử. **Tự xóa khi trả máy hoặc hủy phiếu** |
| BR-05 | Ảnh tình trạng: JPEG, PNG hoặc WebP, tối đa 1,5 MB mỗi ảnh (giao diện tự thu nhỏ trước khi gửi), tối đa 8 ảnh mỗi phiếu, lưu trong cơ sở dữ liệu (nằm trong bản sao lưu) |

### 2.2. Trạng thái và lịch sử

| Mã | Quy tắc |
|---|---|
| BR-06 | Chỉ chuyển theo bảng ở mục 1. Mỗi yêu cầu đổi trạng thái gửi kèm trạng thái người dùng đang thấy (`from`); khác trạng thái thật thì báo xung đột `409 STALE` để tải lại, tránh hai người thao tác chồng nhau |
| BR-07 | Mọi thay đổi ghi `job_events` (chỉ thêm, không sửa, không xóa): loại, trạng thái trước và sau, ghi chú, dữ liệu kèm theo, người làm, thời điểm. Sửa thông tin tiếp nhận bắt buộc lý do và lưu giá trị trước khi sửa |
| BR-15 | Phiếu chưa xong (trước `ready`) có hẹn trả đã qua là **trễ hẹn**: tô đỏ ở danh sách, bảng việc, tổng quan; có bộ lọc riêng |

### 2.3. Báo giá và khách duyệt

| Mã | Quy tắc |
|---|---|
| BR-08 | Báo giá gồm dòng linh kiện (chọn từ kho) và dòng công (chọn từ bảng giá công hoặc tự nhập tên). Giá mặc định lấy từ danh mục; giá khác danh mục cần quyền `job.price`; công tự nhập phải có giá. Lập lại báo giá chỉ thay các dòng **chờ duyệt**; dòng đã duyệt giữ nguyên. **Phát sinh** giữa lúc sửa là báo giá bổ sung (`quote_round` tăng), phiếu quay về Chờ khách duyệt |
| BR-09 | Khách duyệt hoặc từ chối **từng hạng mục**, ghi kênh xác nhận (tại tiệm, gọi điện, tin nhắn) và ghi chú. Mọi dòng chờ duyệt phải được quyết. Sau duyệt: thiếu kho thì Chờ linh kiện, đủ thì Đang sửa. Dòng chưa duyệt không xuất kho được |
| BR-10 | Khách từ chối hết, hoặc kỹ thuật báo **không sửa được**: phiếu sang Chờ trả với `result = not_repaired`, khách trả **phí kiểm tra** (mặc định trong Cài đặt, sửa trên từng phiếu cần quyền). Báo không sửa được thì phải hoàn kho linh kiện đã xuất trước |
| BR-21 | Giảm giá cần quyền `job.price` và lý do, không lớn hơn tổng hạng mục đã duyệt; ghi nhật ký thao tác. Giảm giá phân bổ theo tỉ lệ vào các dòng khi trả máy |

Tiền phải trả = tổng dòng đã duyệt − giảm giá; nếu không có dòng nào được duyệt thì bằng phí kiểm tra (`jobDue`).

### 2.4. Linh kiện và kho

| Mã | Quy tắc |
|---|---|
| BR-11 | Chỉ xuất linh kiện cho **dòng đã duyệt**, khi phiếu đang Chờ linh kiện hoặc Đang sửa (xuất đủ từ Chờ linh kiện thì tự sang Đang sửa); không vượt số lượng của dòng; tồn kho không âm. Mỗi lần xuất ghi `stock_moves` và chốt giá vốn bình quân lúc xuất vào dòng |
| BR-12 | Hoàn kho phần đã xuất (không dùng, lắp nhầm) bắt buộc lý do. Hủy phiếu tự hoàn hết linh kiện đã xuất |
| BR-13 | Giá vốn **bình quân gia quyền** cập nhật mỗi lần nhập kho. Kiểm kê: nhập số đếm thực tế và lý do, ghi phiếu điều chỉnh chênh lệch. Giá vốn chỉ chủ tiệm, quản lý, thủ kho thấy |
| BR-24 | Khi trả máy ghi nhận đã trả linh kiện cũ cho khách hay không (theo thỏa thuận) |

### 2.5. Phân thợ, trả máy, tiền

| Mã | Quy tắc |
|---|---|
| BR-14 | Phân hoặc đổi kỹ thuật viên cần quyền `job.assign`; dòng công của thợ cũ (chưa trả máy) chuyển sang thợ mới; ghi lịch sử. Kỹ thuật viên thấy và xử lý việc của mình |
| BR-16 | Trả máy chỉ từ Chờ trả: ghi người nhận (bắt buộc), số điện thoại; thu **đúng** số còn phải trả (chia tối đa 3 cách trả, có VietQR); khách trả trước dư thì hoàn tiền thừa bằng chứng từ hoàn. Lúc trả máy chốt: giảm giá phân bổ, hoa hồng từng dòng công, **hạn bảo hành từng dòng** (= lúc trả + số ngày bảo hành của dòng, chỉ khi đã sửa), xóa mật khẩu máy |
| BR-17 | Cọc lúc nhận hoặc thu trước bất kỳ lúc nào (quyền `job.deliver`), không vượt số phải trả khi đã có báo giá duyệt. Hủy phiếu đã thu tiền thì lập chứng từ hoàn tiền tương ứng |
| BR-18 | Phiếu đã trả **không sửa, không hủy**. Điều chỉnh bằng chứng từ liên kết: hoàn tiền (quyền `job.cancel`, lý do, không vượt số đã thu) hoặc phiếu bảo hành |
| BR-20 | Hủy phiếu cần quyền `job.cancel` và lý do; chỉ khi chưa trả máy; tự hoàn kho, tự hoàn tiền đã thu, xóa mật khẩu máy |
| BR-22 | Hoa hồng của dòng công: phần trăm trên tiền công sau giảm giá phân bổ, hoặc số tiền cố định mỗi lần làm; mức riêng của từng thợ (nếu có) ghi đè mức chung. Chốt cố định lúc trả máy |

### 2.6. Bảo hành

| Mã | Quy tắc |
|---|---|
| BR-19 | Tra bảo hành theo IMEI, số điện thoại hoặc mã phiếu (chỉ phiếu đã trả). Phiếu bảo hành **liên kết phiếu gốc** đã trả (`warranty_of`), không tính phí kiểm tra. Dòng chọn hạng mục bảo hành (`warrantyLineId`) còn hạn thì giá 0, hết hạn tính như thường. Không mở phiếu bảo hành của một phiếu bảo hành chưa trả. Phiếu gốc hiện danh sách phiếu bảo hành đã mở |

### 2.7. Tiền công (TC)

| Mã | Quy tắc |
|---|---|
| TC-01 | Mỗi công việc có hoa hồng (phần trăm hoặc cố định); đặt mức riêng cho từng thợ |
| TC-02 | Hoa hồng lưu cố định trên dòng lúc trả máy; đổi mức sau đó không đổi tiền công cũ |
| TC-04 | Khoản theo kỳ: thưởng, phạt, tạm ứng; lương cứng tháng theo ngày áp dụng |
| TC-05 | Bảng tiền công theo kỳ: số máy đã trả, tiền công làm ra, hoa hồng, thưởng, phạt, tạm ứng, lương cứng, còn nhận. Thợ xem của mình; xuất Excel |
| TC-06 / BR-23 | Chốt kỳ (chủ tiệm): sau khi chốt không trả máy, không hoàn tiền, không sửa khoản tiền công vào ngày trong kỳ; mở chốt có ghi nhật ký |

### 2.8. Báo cáo (BR-25)

Theo kỳ: máy nhận, máy trả, hủy, không sửa; doanh thu (tách công, linh kiện, phí kiểm tra), giảm giá, giá vốn linh kiện, lãi gộp, hoàn tiền; theo cách trả; theo ngày; theo kỹ thuật viên (số máy, tiền công, hoa hồng, giờ sửa trung bình); thời gian sửa trung bình (nhận → chờ trả), tỉ lệ đúng hẹn; phiếu bảo hành và lỗi lặp theo model; linh kiện dùng nhiều, công việc làm nhiều; linh kiện dưới tồn tối thiểu; máy đang ở tiệm theo trạng thái; thu chi và lãi lỗ đơn giản. Xuất Excel báo cáo, danh sách phiếu, tiền công.

## 3. Kiểm soát chung

| Yêu cầu | Cách làm |
|---|---|
| Phân quyền theo vai trò | Bảng mục 9; máy chủ kiểm lại mọi API (`requirePerm`), giao diện chỉ ẩn nút |
| Chi nhánh | Bản 0.1 một tiệm. Nhiều chi nhánh là việc sau 0.1 (xem `03-ke-hoach.md`) |
| Lưu người, thời điểm, lý do sửa, hủy, giảm giá | `job_events` + `audit_log`; lý do bắt buộc khi sửa thông tin, giảm giá, hủy, hoàn tiền, hoàn kho, kiểm kê, xem mật khẩu |
| Giao dịch đã chốt điều chỉnh bằng chứng từ liên kết | BR-18, TC-06 |
| Chống gửi trùng | BR-03 |
| Tìm kiếm, lọc, xuất Excel | Danh sách phiếu: mã, tên, số điện thoại, IMEI, model; lọc nhóm trạng thái, trễ hẹn, theo thợ; Excel |
| Sao lưu | Theo khuôn: tự động hằng ngày và trước khi nâng cấp, tải bản sao lưu, khôi phục |
| Đối soát cuối ca/kỳ | Sổ quỹ theo ngày (tiền mặt từ phiếu + thu chi), kiểm két, chốt kỳ tiền công |

## 4. Các phân hệ

| Phân hệ | Chức năng |
|---|---|
| Phiếu sửa | Danh sách, lọc, tìm, Excel, tra bảo hành, tiếp nhận, chi tiết phiếu (thao tác theo trạng thái, báo giá, duyệt, xuất/hoàn kho, tiền, ảnh, lịch sử, ghi chú) |
| Bảng việc | Cột theo trạng thái đang mở, trễ hẹn tô đỏ, lọc việc của tôi |
| Kho linh kiện | Danh mục, tồn, đang chờ (đã duyệt chưa xuất), giá bán, giá vốn, nhập kho, kiểm kê, lịch sử xuất nhập |
| In | Biên nhận (mã QR), báo giá, phiếu trả máy và bảo hành (khổ 80 mm) |
| Khách hàng | Tìm, ghi chú, lịch sử phiếu, số lần gửi máy, tổng chi tiêu |
| Nhân viên | Kỹ thuật viên và nhân viên, tài khoản, lương cứng, hoa hồng riêng |
| Thu chi, tiền công, tổng quan | Theo khuôn HOLO Salon, đổi nguồn số liệu sang phiếu sửa |
| Cài đặt | Thông tin tiệm, phí kiểm tra, bảo hành công mặc định, điều khoản in trên biên nhận, bảng giá công, VietQR, giao diện, ngôn ngữ, sao lưu |

## 9. Phân quyền

| Quyền | Chủ tiệm | Quản lý | Tiếp nhận, thu ngân | Kỹ thuật viên | Thủ kho |
|---|---|---|---|---|---|
| `job.view` xem phiếu, bảng việc | ✓ | ✓ | ✓ | ✓ | ✓ |
| `job.create` tiếp nhận | ✓ | ✓ | ✓ | | |
| `job.work` chẩn đoán, báo giá, đổi trạng thái sửa | ✓ | ✓ | | ✓ | |
| `job.assign` phân thợ | ✓ | ✓ | | | |
| `job.approve` ghi nhận khách duyệt | ✓ | ✓ | ✓ | | |
| `job.deliver` cọc, thu tiền, trả máy | ✓ | ✓ | ✓ | | |
| `job.price` sửa giá, giảm giá, phí kiểm tra | ✓ | ✓ | | | |
| `job.cancel` hủy phiếu, hoàn tiền | ✓ | ✓ | | | |
| `job.passcode` xem mật khẩu máy | ✓ | ✓ | | phiếu của mình | |
| `part.issue` xuất, hoàn linh kiện | ✓ | ✓ | | ✓ | ✓ |
| `stock.manage` linh kiện, nhập kho, kiểm kê | ✓ | ✓ | | | ✓ |
| `customer.manage` khách hàng | ✓ | ✓ | ✓ | | |
| `cash.manage` thu chi | ✓ | ✓ | | | |
| `report.view`, `payroll.view_all`, `payroll.manage` | ✓ | ✓ | | | |
| `payroll.close`, `catalog.manage`, `settings.manage`, `users.manage` | ✓ | | | | |

Mọi người xem được tiền công của chính mình.

## 10. Dữ liệu

Kiến trúc theo khuôn HOLO: Fastify + `node:sqlite`. Migration chỉ thêm mới (`apps/server/src/db/migrations.ts`).

| Bảng | Nội dung chính |
|---|---|
| `users`, `sessions`, `settings`, `audit_log` | Theo khuôn |
| `services` | Bảng giá công: nhóm, giá, hoa hồng, ngày bảo hành |
| `staff`, `staff_service_rates`, `staff_salaries` | Nhân viên (`is_tech`), hoa hồng riêng, lương cứng theo ngày áp dụng |
| `customers` | Khách hàng |
| `parts` | Linh kiện: mã, tên, đơn vị, giá bán, tồn (`CHECK >= 0`), giá vốn bình quân, tồn tối thiểu, ngày bảo hành |
| `jobs` | Phiếu: mã, ngày, trạng thái, kết quả, khách, thiết bị, IMEI, tình trạng, phụ kiện, lỗi, mật khẩu mã hóa, hẹn trả, thợ chính, phiếu gốc bảo hành, chẩn đoán, lần báo giá, phí kiểm tra, giảm giá và lý do, số phải trả khi trả máy, người nhận, đã trả linh kiện cũ, hủy (người, lúc, lý do), `client_key` |
| `job_lines` | Dòng báo giá: loại, linh kiện hoặc công việc, tên, số lượng, giá, trạng thái duyệt, lần báo giá, thợ, số đã xuất, giá vốn, bảo hành, hạn bảo hành, dòng gốc được bảo hành, giảm giá phân bổ, hoa hồng, người và lúc duyệt |
| `stock_moves` | Nhập, xuất theo phiếu, hoàn, điều chỉnh: số lượng có dấu, giá vốn, phiếu, dòng, nhà cung cấp, ghi chú, `client_key` |
| `job_payments` | Cọc, thu, hoàn: cách trả, số tiền, ngày, `client_key` |
| `job_events` | Lịch sử phiếu (BR-07) |
| `job_photos` | Ảnh tình trạng (BLOB) |
| `cash_entries`, `cash_counts` | Thu chi ngoài phiếu, kiểm két |
| `payroll_items`, `payroll_periods` | Khoản tiền công, kỳ đã chốt |

## 11. Cập nhật tức thời giữa các máy

Máy chủ phát sự kiện qua SSE (`/api/v1/events`) với loại `jobs`, `stock`, `catalog`; các màn đang mở tự tải lại (danh sách phiếu, bảng việc, chi tiết phiếu, kho). Mất kết nối thì tự nối lại.

## 12. Kiểm thử bắt buộc

- Mỗi quy tắc BR-01 đến BR-25 và TC có ít nhất một test API (fastify inject) mang mã trong tên.
- Phân quyền theo bảng mục 9 (`tests/api.test.ts`).
- Tiền khớp từng đồng: phải trả, đã thu, hoàn, hoa hồng, giá vốn bình quân.
- i18n đủ bản dịch tiếng Anh cho mọi câu `t()` (`tests/i18n.test.ts`).
