// SPDX-License-Identifier: GPL-3.0-or-later
// Bản dịch tiếng Anh của module Hướng dẫn. Khóa = câu tiếng Việt gốc (như packages/shared/src/i18n/en).
// Để riêng trong module để chép sang app HOLO khác chỉ cần chép cả thư mục onboarding/
const en: Record<string, string> = {
  // Giao diện chung
  'Hướng dẫn': 'Guide',
  'Hướng dẫn màn này': 'Guide for this screen',
  'Có gì mới': "What's new",
  'Tiếp': 'Next',
  'Trước': 'Back',
  'Xong': 'Done',
  'Đóng': 'Close',
  'Bước {current}/{total}': 'Step {current}/{total}',
  'Xem': 'Start',
  'Xem lại': 'Replay',
  'Đã xem': 'Viewed',
  'Có cập nhật': 'Updated',
  'Mới': 'New',
  'Tất cả hướng dẫn': 'All guides',
  'Hướng dẫn từng bước': 'Step-by-step guides',
  'Bấm "Xem" để được chỉ từng bước ngay trên màn hình. Chỉ liệt kê các màn tài khoản của bạn được dùng.':
    'Click "Start" for an on-screen walkthrough. Only screens your account can use are listed.',
  'Hiện lại hướng dẫn cho người mới': 'Show beginner guides again',
  'Đã bật lại hướng dẫn cho người mới.': 'Beginner guides are back on.',
  'Bật hướng dẫn và mẹo trên màn hình': 'Show on-screen guides and tips',
  'Tắt thì không tự hiện hướng dẫn, ẩn nút ❓ và danh sách việc cần làm. Lưu riêng trên máy này cho tài khoản của bạn.':
    'When off, guides no longer start on their own and the ❓ button and to-do list are hidden. Saved on this device for your account.',
  'Hướng dẫn đang tắt. Bật lại để dùng nút ❓ và danh sách việc cần làm.': 'Guides are turned off. Turn them on to use the ❓ button and the to-do list.',
  'Hướng dẫn đã bị tắt khi đóng gói phần mềm.': 'Guides were disabled when this build was made.',
  'Hướng dẫn nhanh (văn bản)': 'Quick guide (text)',
  'Bản hướng dẫn dạng chữ hiện có bằng tiếng Việt.': 'The text guide is currently available in Vietnamese only.',
  'Không mở được hướng dẫn trên màn này.': 'Could not open the guide on this screen.',
  'Màn này chưa có hướng dẫn từng bước. Xem tất cả hướng dẫn?': 'This screen has no walkthrough yet. See all guides?',
  // Checklist
  'Việc cần làm để bắt đầu': 'Getting started',
  'Bấm một việc để được hướng dẫn từng bước.': 'Click a task for a step-by-step walkthrough.',
  '{done}/{total} việc': '{done}/{total} tasks',
  'Thu gọn': 'Collapse',
  'Mở rộng': 'Expand',
  'Ẩn': 'Hide',
  'Hiện danh sách việc cần làm': 'Show the to-do list',
  'Đã ẩn danh sách việc cần làm. Mở lại ở trang Hướng dẫn.': 'To-do list hidden. Reopen it from the Guide page.',
  'Tuyệt vời! Bạn đã hoàn thành các bước bắt đầu.': 'Great! You have finished getting started.',
  'Điền thông tin tiệm': 'Fill in shop details',
  'Lập bảng giá công': 'Set up labor prices',
  'Thêm linh kiện và nhập kho': 'Add parts and receive stock',
  'Tiếp nhận máy đầu tiên': 'Take in your first device',
  'Trả máy, thu tiền lần đầu': 'Hand back a device and take payment',
  'Xem tiền công kỹ thuật viên': 'View technician pay',
  // Tour: Chào mừng
  'Chào mừng đến HOLO Repair': 'Welcome to HOLO Repair',
  'Làm quen menu, các con số của tiệm và danh sách việc cần làm.': "Get to know the menu, the shop's numbers and the to-do list.",
  'Hướng dẫn sẽ đi lần lượt qua các màn chính của tiệm sửa chữa, theo đúng đường đi của một chiếc máy: nhận máy, sửa, trả máy. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.':
    'The guide walks through the main screens of the repair shop in the order a device moves: intake, repair, hand-back. Click "Next" to continue, "Skip" to stop; reopen and continue any time from Guide.',
  'Menu chính': 'Main menu',
  'Phiếu sửa, Bảng việc, Kho linh kiện, Thu chi, Tiền công, Cài đặt. Bạn chỉ thấy các màn mà tài khoản được phép dùng.':
    'Repair jobs, Job board, Parts stock, Cash book, Technician pay, Settings. You only see the screens your account may use.',
  'Máy đang ở tiệm': 'Devices in the shop',
  'Số máy ở từng bước: đã nhận, đang kiểm tra, chờ khách duyệt, chờ linh kiện, đang sửa, chờ trả. Ô đỏ là máy đã quá giờ hẹn trả. Bấm một ô để xem danh sách.':
    'Devices at each step: received, diagnosing, awaiting approval, waiting for parts, repairing, ready. The red box counts devices past their promised time. Click a box to see the list.',
  'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của tiệm). Bấm một việc để được hướng dẫn từng bước.':
    "Six tasks that tick themselves off as you complete them (based on the shop's data). Click a task for a step-by-step walkthrough.",
  'Cần trợ giúp?': 'Need help?',
  'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.':
    'The ❓ button in the corner runs the guide from the current screen to the end, or just this screen. The Guide page in the menu replays everything or continues where you stopped.',
  // Tour: Cài đặt tiệm
  'Cài đặt tiệm': 'Shop settings',
  'Thông tin in trên biên nhận, phí kiểm tra, bảo hành công, điều khoản nhận máy.': 'Details printed on receipts, inspection fee, labor warranty, intake terms.',
  'Thông tin tiệm': 'Shop details',
  'Tên tiệm, địa chỉ, số điện thoại. Các thông tin này in trên biên nhận, báo giá và phiếu trả máy.': 'Shop name, address, phone. They are printed on intake receipts, quotes and hand-back slips.',
  'Quy định sửa chữa': 'Repair rules',
  'Phí kiểm tra (thu khi khách không sửa), số ngày bảo hành công mặc định và điều khoản in ở cuối biên nhận, ví dụ nhắc khách sao lưu dữ liệu.':
    'Inspection fee (charged when the customer declines the repair), default labor warranty days and the terms printed at the bottom of the receipt, e.g. a reminder to back up data.',
  'Lưu cài đặt': 'Save settings',
  'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.': 'Click "Save changes" after editing. This task ticks itself off once a phone number or address is set.',
  // Tour: Bảng giá công
  'Bảng giá công': 'Labor prices',
  'Các công việc hay làm: giá công, hoa hồng kỹ thuật viên, số ngày bảo hành.': 'Common jobs: labor price, technician commission, warranty days.',
  'Tab Bảng giá công': 'Labor prices tab',
  'Bấm tab "Bảng giá công" để lập danh sách công việc: thay màn hình, thay pin, vệ sinh máy, cài phần mềm…': 'Click the "Labor prices" tab to list your jobs: screen replacement, battery replacement, cleaning, software install…',
  'Thêm công việc': 'Add a job',
  'Mỗi công việc có giá công, nhóm, hoa hồng cho kỹ thuật viên (theo % hoặc số tiền) và số ngày bảo hành. Lúc báo giá chỉ cần chọn, không phải gõ lại.':
    'Each job has a labor price, group, technician commission (percent or fixed amount) and warranty days. When quoting, just pick it instead of typing again.',
  // Tour: Nhân viên
  'Nhân viên và kỹ thuật viên': 'Staff and technicians',
  'Nhân viên': 'Staff',
  'Thêm kỹ thuật viên, tài khoản đăng nhập theo vai trò.': 'Add technicians and role-based logins.',
  'Thêm nhân viên': 'Add staff',
  'Thêm kỹ thuật viên để phân phiếu và tính tiền công. Tạo tài khoản đăng nhập khi người đó cần dùng phần mềm: tiếp nhận, kỹ thuật viên, thủ kho, quản lý.':
    'Add technicians to assign jobs and calculate pay. Create a login only when the person needs the software: front desk, technician, storekeeper, manager.',
  'Danh sách nhân viên': 'Staff list',
  'Người nghỉ việc thì bỏ chọn Đang làm, lịch sử phiếu và tiền công vẫn giữ.': 'When someone leaves, untick Working here; job and pay history is kept.',
  // Tour: Kho linh kiện
  'Kho linh kiện': 'Parts stock',
  'Thêm linh kiện, nhập kho, kiểm kê, xem lịch sử xuất nhập.': 'Add parts, receive stock, count stock, view stock history.',
  'Thêm linh kiện': 'Add a part',
  'Mã, tên, giá bán, mức tồn tối thiểu và số ngày bảo hành của linh kiện, ví dụ màn hình, pin, chân sạc.': 'Code, name, selling price, minimum stock and warranty days of the part, e.g. screens, batteries, charging ports.',
  'Tồn kho và nhập kho': 'Stock and receiving',
  'Các nút cuối mỗi dòng: nhập kho (ghi giá vốn, nhà cung cấp), kiểm kê, lịch sử, sửa. Linh kiện sắp hết được báo ở Tổng quan.':
    'Buttons at the end of each row: receive stock (with cost and supplier), count, history, edit. Low-stock parts are flagged on Overview.',
  'Lịch sử xuất nhập': 'Stock history',
  'Linh kiện xuất theo từng phiếu sửa; hủy hạng mục thì hoàn về kho. Mọi lần nhập, xuất, điều chỉnh đều ghi lại ở đây.':
    'Parts are issued per repair job; cancelling an item returns them to stock. Every receipt, issue and adjustment is recorded here.',
  // Tour: Tiếp nhận máy
  'Tiếp nhận máy': 'Device intake',
  'Nhận máy': 'Intake',
  'Ghi khách, thiết bị, lỗi, tình trạng, mật khẩu, hẹn trả rồi in biên nhận.': 'Record the customer, device, fault, condition, passcode and promised time, then print a receipt.',
  'Khách hàng': 'Customer',
  'Gõ số điện thoại: khách cũ tự hiện tên và máy đã sửa trước đây.': 'Type the phone number: returning customers show up with their name and previously repaired devices.',
  'Thiết bị': 'Device',
  'Loại máy, hãng, model, IMEI hoặc số serial. IMEI dùng để tra bảo hành về sau.': 'Device type, brand, model, IMEI or serial number. The IMEI is used for warranty lookups later.',
  'Lỗi và tình trạng': 'Fault and condition',
  'Ghi lỗi khách báo, tình trạng bên ngoài (trầy, nứt, cấn móp), phụ kiện để lại và chụp ảnh lúc nhận để tránh tranh chấp khi trả máy.':
    'Record the reported fault, outside condition (scratches, cracks, dents), accessories left and photos at intake to avoid disputes at hand-back.',
  'Mật khẩu, hẹn trả, cọc': 'Passcode, promised time, deposit',
  'Mật khẩu máy chỉ lưu khi cần, được mã hóa và tự xóa khi trả máy. Đặt giờ hẹn trả, phân kỹ thuật viên, thu cọc nếu có.':
    'The device passcode is stored only when needed, encrypted and erased at hand-back. Set the promised time, assign a technician and take a deposit if any.',
  'Lưu phiếu và in biên nhận': 'Save and print the receipt',
  'Bấm "Lưu phiếu". Chọn "In biên nhận" để in ngay biên nhận có mã QR đưa khách giữ.': 'Click "Save job". Tick "Print receipt" to print a receipt with a QR code for the customer right away.',
  // Tour: Bảng việc
  'Bảng việc và xử lý phiếu': 'Job board and working a job',
  'Bảng việc': 'Job board',
  'Theo dõi máy theo từng bước, báo giá, ghi khách duyệt, xuất linh kiện, kiểm thử.': 'Follow devices step by step, quote, record approval, issue parts, test.',
  'Máy theo từng bước': 'Devices step by step',
  'Mỗi cột là một bước: đã nhận, đang kiểm tra, chờ khách duyệt, chờ linh kiện, đang sửa, kiểm thử, chờ trả. Thẻ đỏ là máy đã quá giờ hẹn trả. Bấm một thẻ để mở phiếu.':
    'Each column is a step: received, diagnosing, awaiting approval, waiting for parts, repairing, testing, ready. Red cards are past their promised time. Click a card to open the job.',
  'Xử lý một phiếu sửa': 'Working a repair job',
  'Trong phiếu: kỹ thuật viên ghi chẩn đoán và báo giá (linh kiện + công), tiếp nhận ghi khách đồng ý từng hạng mục, linh kiện được xuất từ kho, sửa xong thì kiểm thử rồi chuyển sang Chờ trả. Mọi lần đổi trạng thái đều ghi ai làm, lúc nào.':
    'Inside a job: the technician records the diagnosis and quote (parts + labor), the front desk records which items the customer approves, parts are issued from stock, and after repair the device is tested and moved to Ready. Every status change records who did it and when.',
  // Tour: Phiếu sửa
  'Phiếu sửa, trả máy và bảo hành': 'Repair jobs, hand-back and warranty',
  'Phiếu sửa': 'Repair jobs',
  'Tìm phiếu, trả máy thu tiền, tra bảo hành theo IMEI.': 'Find jobs, hand back devices and take payment, look up warranty by IMEI.',
  'Lọc phiếu': 'Filter jobs',
  'Đang xử lý, Trễ hẹn, Chờ trả, Chờ khách duyệt, Đã trả, Đã hủy. Khách tới lấy máy: mở tab Chờ trả.': 'In progress, Overdue, Ready, Awaiting approval, Delivered, Cancelled. When a customer comes to collect: open Ready.',
  'Tìm phiếu': 'Find a job',
  'Tìm theo mã phiếu, tên khách, số điện thoại, IMEI hoặc model.': 'Search by job code, customer name, phone, IMEI or model.',
  'Trả máy, thu tiền': 'Hand back and take payment',
  'Mở phiếu đang Chờ trả, bấm "Trả máy": thu tiền mặt, chuyển khoản VietQR hoặc thẻ, ghi người nhận máy, in phiếu trả máy. Tiền mặt tự vào sổ quỹ, hoa hồng kỹ thuật viên được chốt.':
    'Open a Ready job and click "Hand back": take cash, VietQR transfer or card, record who collected it, print the hand-back slip. Cash goes into the cash book and technician commission is locked in.',
  'Tra bảo hành': 'Warranty lookup',
  'Khách mang máy quay lại: gõ IMEI hoặc số điện thoại để xem hạng mục còn bảo hành, rồi mở phiếu bảo hành nối với phiếu cũ.':
    'A customer comes back: type the IMEI or phone number to see which items are still under warranty, then open a warranty job linked to the original.',
  'Khách mang máy tới: bấm đây để tạo phiếu mới.': 'A customer brings a device: click here to create a new job.',
  // Tour: Thu chi
  'Thu chi và kiểm két': 'Cash book and cash count',
  'Thu chi': 'Cash book',
  'Sổ quỹ tiền mặt, phiếu thu chi khác, kiểm két cuối ngày.': 'Cash book, other income and expenses, end-of-day cash count.',
  'Sổ quỹ tiền mặt': 'Cash book',
  'Tiền mặt thu cọc và trả máy tự vào sổ quỹ. Tồn đầu, thu, chi và tồn cuối của từng ngày.': 'Cash from deposits and hand-backs goes into the cash book automatically. Opening balance, in, out and closing balance for each day.',
  'Phiếu thu, phiếu chi': 'Income and expense entries',
  'Ghi các khoản khác: tiền mặt bằng, điện nước, mua dụng cụ, nhập linh kiện trả tiền mặt.': 'Record other items: rent, utilities, tools, parts paid in cash.',
  'Kiểm két': 'Cash count',
  'Cuối ngày đếm tiền thật trong két, phần mềm báo thừa hoặc thiếu so với sổ.': 'At the end of the day count the real cash; the software shows any surplus or shortfall against the book.',
  // Tour: Báo cáo
  'Báo cáo': 'Reports',
  'Doanh thu, lãi gộp, máy đã trả, tỉ lệ đúng hẹn, xuất Excel.': 'Revenue, gross profit, devices delivered, on-time rate, Excel export.',
  'Chọn khoảng ngày': 'Pick a date range',
  'Báo cáo nằm ở cuối màn Tổng quan: chọn hôm nay, tuần này, tháng này, tháng trước hoặc khoảng tùy ý.': 'Reports are at the bottom of Overview: pick today, this week, this month, last month or a custom range.',
  'Số liệu tổng': 'Totals',
  'Doanh thu, lãi gộp (doanh thu trừ giá vốn linh kiện), số máy đã trả và tỉ lệ trả đúng hẹn. Bên dưới là doanh thu theo ngày, theo kỹ thuật viên, linh kiện dùng nhiều, bảo hành.':
    'Revenue, gross profit (revenue minus parts cost), devices delivered and on-time rate. Below: revenue by day, by technician, top parts, warranty.',
  'Xuất Excel': 'Export to Excel',
  'Tải báo cáo về máy để gửi kế toán hoặc lưu trữ.': 'Download the report to send to your accountant or keep on file.',
  // Tour: Tiền công
  'Tiền công kỹ thuật viên': 'Technician pay',
  'Tiền công': 'Pay',
  'Hoa hồng theo phiếu, lương cứng, thưởng, phạt, tạm ứng, chốt kỳ.': 'Commission per job, base salary, bonuses, penalties, advances, closing a period.',
  'Chọn kỳ': 'Pick a period',
  'Chọn tháng hoặc khoảng ngày cần xem tiền công.': 'Pick the month or date range to view pay for.',
  'Tiền công từng người': 'Pay per person',
  'Còn nhận = hoa hồng + thưởng + lương cứng − phạt − tạm ứng. Hoa hồng chốt trên từng dòng công lúc trả máy. Kỹ thuật viên chỉ thấy tiền công của mình.':
    'To receive = commission + bonus + base salary − penalties − advances. Commission is locked on each labor line at hand-back. Technicians only see their own pay.',
  // Tour: Giao diện
  'Giao diện và ngôn ngữ': 'Appearance and language',
  'Tiếng Việt / English, chế độ tối, màu chủ đạo, menu ngang hoặc dọc.': 'Vietnamese / English, dark mode, accent color, horizontal or vertical menu.',
  'Ngôn ngữ': 'Language',
  'Đổi giữa tiếng Việt và English. Lưu riêng trên máy này.': 'Switch between Vietnamese and English. Saved on this device only.',
  'Giao diện': 'Appearance',
  'Tab "Giao diện & ngôn ngữ": chế độ sáng / tối, màu chủ đạo, màu nền menu, menu ngang hoặc dọc, bật tắt hướng dẫn.':
    'The "Appearance & language" tab: light / dark mode, accent color, menu background, horizontal or vertical menu, turning the guide on or off.',
  'Tùy chỉnh giao diện': 'Customize appearance',
  'Đổi xong áp dụng ngay, lưu riêng trên từng máy.': 'Changes apply immediately and are saved per device.',
  // Hành trình
  'Hướng dẫn đầy đủ': 'Complete walkthrough',
  'Đi lần lượt qua các màn chính, từ cài đặt tiệm, bảng giá công, kho linh kiện tới nhận máy, sửa, trả máy và xem báo cáo.':
    'Goes through the main screens in order, from shop settings, labor prices and parts stock to intake, repair, hand-back and reports.',
  'Tổng quan': 'Overview',
  'Tiếp: {screen} →': 'Next: {screen} →',
  'Màn {screen}/{screens} · Bước {current}/{total}': 'Screen {screen}/{screens} · Step {current}/{total}',
  'Bỏ qua': 'Skip',
  'Dừng hướng dẫn': 'Stop the guide',
  'Xem toàn bộ từ đầu': 'Start from the beginning',
  'Tiếp tục từ chỗ dừng': 'Continue where you left off',
  'Đang dừng ở: {screen}': 'Stopped at: {screen}',
  'Từ màn này đến hết': 'From this screen to the end',
  'Chỉ màn này': 'This screen only',
  'Hướng dẫn theo từng màn': 'Guides by screen',
  'Xem lại một màn riêng lẻ.': 'Replay a single screen.',
  'Chạy liền mạch qua {n} màn; màn tài khoản của bạn không dùng sẽ tự bỏ qua.': 'Runs through {n} screens in one go; screens your account cannot use are skipped.',
  // Tour: Khách hàng
  'Khách hàng và lịch sử sửa': 'Customers and repair history',
  'Danh bạ khách': 'Customers',
  'Tìm khách quen, ghi chú, lịch sử máy đã sửa, tổng chi tiêu.': 'Find regulars, notes, history of repaired devices, total spend.',
  'Tìm khách': 'Find a customer',
  'Gõ số điện thoại hoặc tên. Khách được tự lưu khi tiếp nhận máy, nên thường không cần thêm tay.':
    'Type a phone number or name. Customers are saved automatically at device intake, so you rarely need to add them by hand.',
  'Thêm khách': 'Add customer',
  'Thêm trước khách quen hoặc khách là công ty hay gửi nhiều máy: số điện thoại, tên và ghi chú như cần xuất hóa đơn, gọi báo giá trước khi sửa.':
    'Add regulars or business customers who send many devices ahead of time: phone number, name and notes such as needs an invoice, call with a quote before repairing.',
  'Danh sách khách': 'Customer list',
  'Số lần đến, tổng chi tiêu và lần gần nhất. Bấm một dòng để xem lịch sử sửa: máy nào, lỗi gì, kết quả, số tiền; bấm một phiếu để mở phiếu đó, tiện tra bảo hành.':
    'Visits, total spend and last visit. Click a row for the repair history: which device, what fault, the result and amount; click a ticket to open it, handy for warranty checks.',
};

export default en;
