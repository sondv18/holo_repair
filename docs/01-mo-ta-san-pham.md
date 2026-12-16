# 01 · Mô tả sản phẩm — HOLO Repair

> Phần mềm quản lý tiệm sửa điện thoại, máy tính, đồ điện tử: **phiếu sửa nhiều trạng thái** từ lúc nhận máy đến lúc trả máy, báo giá cho khách duyệt, kho linh kiện, bảo hành theo phiếu, tiền công kỹ thuật viên, thu chi và báo cáo. Miễn phí, mã nguồn mở (GPL-3.0), cùng khuôn với HOLO POS, HOLO Salon và HOLO Content.

## 1. Vấn đề

Tiệm sửa chữa nhỏ thường quản lý bằng sổ tay, giấy biên nhận viết tay và trí nhớ của thợ:

- **Thất lạc thông tin lúc nhận máy.** Máy trầy sẵn hay do tiệm làm trầy? Khách có để lại sạc, sim, thẻ nhớ không? Không ghi rõ thì dễ tranh chấp khi trả máy.
- **Mật khẩu máy khách** ghi trên giấy dán vào máy, ai cũng đọc được, và vẫn còn sau khi trả máy.
- **Báo giá miệng.** Khách bảo đã đồng ý thay màn nhưng không đồng ý thay pin; phát sinh giữa chừng không ai ghi.
- **Linh kiện xuất không theo phiếu**, cuối tháng không biết tồn bao nhiêu, giá vốn bao nhiêu, lãi thật bao nhiêu.
- **Máy nằm quên trong tiệm**, không ai biết máy nào trễ hẹn, máy nào đang chờ linh kiện.
- **Bảo hành dựa vào trí nhớ:** khách quay lại bảo vừa thay màn ở đây, tiệm không tra được thay lúc nào, bảo hành còn hạn không.
- **Tiền công thợ** cộng tay theo từng máy, hay sai.

## 2. Giải pháp: một phiếu sửa đi suốt vòng đời của máy

```
Tiếp nhận → Kiểm tra → Báo giá → Khách duyệt → (Chờ linh kiện) → Đang sửa → Kiểm thử → Chờ trả → Đã trả
                                   └─ khách không sửa / không sửa được → Chờ trả (thu phí kiểm tra)
```

1. **Tiếp nhận máy trong một màn:** khách (tự nhận khách cũ theo số điện thoại), loại máy, hãng, model, IMEI/serial, lỗi khách báo, tình trạng bên ngoài và phụ kiện bằng nút bấm nhanh, ảnh chụp tình trạng, hẹn trả, cọc. In **biên nhận** có mã phiếu và mã QR.
2. **Mật khẩu máy an toàn:** mặc định không lưu; nếu cần thì lưu mã hóa, chỉ kỹ thuật viên được phân xem được, mỗi lần xem phải nhập lý do và ghi lịch sử, **tự xóa khi trả máy hoặc hủy phiếu**.
3. **Báo giá theo hạng mục** (linh kiện từ kho, công việc từ bảng giá), khách duyệt **từng hạng mục** tại tiệm, qua điện thoại hoặc tin nhắn. Phát sinh giữa chừng là báo giá bổ sung, khách duyệt lại. Khách không sửa thì chỉ thu phí kiểm tra.
4. **Linh kiện xuất kho theo phiếu**, chỉ cho hạng mục đã duyệt; hoàn kho khi không dùng; giá vốn bình quân; nhập kho, kiểm kê có lý do.
5. **Bảng việc** cho thợ: máy nào đang ở bước nào, máy nào trễ hẹn tô đỏ.
6. **Trả máy có xác nhận:** người nhận, thu đủ số còn lại (chia nhiều cách trả, VietQR), ghi đã trả linh kiện cũ. Phiếu tự chốt hoa hồng kỹ thuật viên và **hạn bảo hành từng hạng mục**.
7. **Bảo hành liên kết phiếu gốc:** tra theo IMEI, số điện thoại hoặc mã phiếu; hạng mục còn hạn thì làm miễn phí.
8. **Mọi thay đổi có dấu vết:** lịch sử phiếu ghi người, thời điểm, trạng thái trước và sau, lý do; giảm giá, sửa thông tin, hủy phiếu đều bắt buộc lý do; phiếu đã trả chỉ điều chỉnh bằng chứng từ hoàn tiền hoặc phiếu bảo hành.
9. **Tiền công, thu chi, báo cáo:** doanh thu tách công và linh kiện, giá vốn, lãi gộp, thời gian sửa trung bình, tỉ lệ đúng hẹn, lỗi lặp theo model, linh kiện sắp hết, công theo kỹ thuật viên; xuất Excel.

## 3. Hai cách chạy (giống HOLO POS)

| | Chạy trên máy | Chạy trên VPS |
|---|---|---|
| Cài đặt | Bộ cài Windows `RepairHoloAI-Setup.exe` | Docker, xem `04-cai-dat-vps.md` |
| Dữ liệu | `%LOCALAPPDATA%\RepairHoloAI\data` | Thư mục `/data` của container |
| Dùng nhiều máy | Bật chia sẻ mạng LAN | Truy cập qua tên miền, HTTPS |

## 4. Ai dùng

| Vai trò | Việc chính |
|---|---|
| Chủ tiệm | Mọi việc, cài đặt, tài khoản, chốt kỳ tiền công |
| Quản lý | Phân thợ, sửa giá, giảm giá, hủy phiếu, kho, thu chi, báo cáo |
| Tiếp nhận, thu ngân | Nhận máy, ghi nhận khách duyệt, thu cọc, trả máy, thu tiền |
| Kỹ thuật viên | Chẩn đoán, báo giá, sửa, xuất linh kiện, xem việc và tiền công của mình |
| Thủ kho | Danh mục linh kiện, nhập kho, kiểm kê, xuất linh kiện theo phiếu |

## 5. Phạm vi

- **Bản 0.1 (đã làm):** toàn bộ vòng đời phiếu sửa ở mục 2, kho linh kiện, bảo hành, tiền công, thu chi, báo cáo, xuất Excel, sao lưu, tiếng Việt và tiếng Anh.
- **Sau 0.1:** nhiều chi nhánh (phân quyền theo chi nhánh, chuyển máy giữa chi nhánh), nhắn tin báo khách máy đã sửa xong, nhà cung cấp và công nợ nhập hàng, linh kiện theo serial, cổng tra cứu tình trạng sửa cho khách.

## 6. Khuôn cho các phần mềm khác

Lõi **phiếu việc nhiều trạng thái** (tiếp nhận, báo giá chờ duyệt, phân người làm, vật tư theo phiếu, trạng thái có lịch sử, hẹn trả, trả và thu tiền, bảo hành theo phiếu, tiền công) là khuôn cho HOLO Laundry, HOLO Tailor, HOLO Maintenance, HOLO Cleaning. Chỗ cần đổi khi nhân bản: danh sách trạng thái và bảng chuyển (`JOB_FLOW` trong `packages/shared/src/repair.ts`), thông tin tiếp nhận (thiết bị → đồ giặt, số đo, địa điểm), nhãn và mẫu in.
