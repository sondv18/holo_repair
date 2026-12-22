// SPDX-License-Identifier: GPL-3.0-or-later
// Nội dung các tour của HOLO Repair. Chỉ là dữ liệu: câu tiếng Việt gốc (dịch ở ../i18n.en.ts) + tên data-tour.
// Thêm tour mới: viết một TourDef, thêm vào TOURS, gắn data-tour="..." vào JSX của màn tương ứng,
// thêm bản dịch tiếng Anh vào ../i18n.en.ts. onboarding.test.ts tự kiểm tra selector có trong mã nguồn.
// Quyền (perms) lấy đúng quyền của menu / nút trong app (packages/shared/src/roles.ts).
import type { ChecklistItemDef, JourneyDef, TourDef } from '../types.ts';

const welcome: TourDef = {
  id: 'welcome',
  title: 'Chào mừng đến HOLO Repair',
  screen: 'Tổng quan',
  summary: 'Làm quen menu, các con số của tiệm và danh sách việc cần làm.',
  routes: ['/dashboard'],
  steps: [
    {
      route: '/dashboard',
      title: 'Chào mừng đến HOLO Repair',
      body: 'Hướng dẫn sẽ đi lần lượt qua các màn chính của tiệm sửa chữa, theo đúng đường đi của một chiếc máy: nhận máy, sửa, trả máy. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.',
    },
    {
      target: ['nav-main', 'nav-mobile-menu'],
      title: 'Menu chính',
      body: 'Phiếu sửa, Bảng việc, Kho linh kiện, Thu chi, Tiền công, Cài đặt. Bạn chỉ thấy các màn mà tài khoản được phép dùng.',
      side: 'right',
    },
    {
      target: 'dash-status',
      optional: true,
      title: 'Máy đang ở tiệm',
      body: 'Số máy ở từng bước: đã nhận, đang kiểm tra, chờ khách duyệt, chờ linh kiện, đang sửa, chờ trả. Ô đỏ là máy đã quá giờ hẹn trả. Bấm một ô để xem danh sách.',
      side: 'bottom',
    },
    {
      target: 'onb-checklist',
      optional: true,
      title: 'Việc cần làm để bắt đầu',
      body: 'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của tiệm). Bấm một việc để được hướng dẫn từng bước.',
      side: 'bottom',
    },
    {
      target: 'onb-help',
      title: 'Cần trợ giúp?',
      body: 'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.',
      side: 'left',
    },
  ],
};

const shop: TourDef = {
  id: 'shop',
  title: 'Cài đặt tiệm',
  screen: 'Cài đặt tiệm',
  summary: 'Thông tin in trên biên nhận, phí kiểm tra, bảo hành công, điều khoản nhận máy.',
  routes: ['/settings'],
  perms: ['settings.manage'],
  steps: [
    {
      target: 'settings-shop',
      route: '/settings',
      title: 'Thông tin tiệm',
      body: 'Tên tiệm, địa chỉ, số điện thoại. Các thông tin này in trên biên nhận, báo giá và phiếu trả máy.',
      side: 'bottom',
    },
    {
      target: 'settings-rules',
      title: 'Quy định sửa chữa',
      body: 'Phí kiểm tra (thu khi khách không sửa), số ngày bảo hành công mặc định và điều khoản in ở cuối biên nhận, ví dụ nhắc khách sao lưu dữ liệu.',
      side: 'top',
    },
    {
      target: 'settings-save',
      title: 'Lưu cài đặt',
      body: 'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.',
      side: 'bottom',
    },
  ],
};

const services: TourDef = {
  id: 'services',
  title: 'Bảng giá công',
  screen: 'Bảng giá công',
  summary: 'Các công việc hay làm: giá công, hoa hồng kỹ thuật viên, số ngày bảo hành.',
  routes: ['/settings'],
  perms: ['catalog.manage'],
  steps: [
    {
      target: 'settings-tabs',
      route: '/settings',
      title: 'Tab Bảng giá công',
      body: 'Bấm tab "Bảng giá công" để lập danh sách công việc: thay màn hình, thay pin, vệ sinh máy, cài phần mềm…',
      side: 'bottom',
      advanceWhen: { appear: 'services-add' },
    },
    {
      target: 'services-add',
      optional: true,
      title: 'Thêm công việc',
      body: 'Mỗi công việc có giá công, nhóm, hoa hồng cho kỹ thuật viên (theo % hoặc số tiền) và số ngày bảo hành. Lúc báo giá chỉ cần chọn, không phải gõ lại.',
      side: 'left',
    },
  ],
};

const staff: TourDef = {
  id: 'staff',
  title: 'Nhân viên và kỹ thuật viên',
  screen: 'Nhân viên',
  summary: 'Thêm kỹ thuật viên, tài khoản đăng nhập theo vai trò.',
  routes: ['/staff'],
  perms: ['users.manage'],
  steps: [
    {
      target: 'staff-add',
      route: '/staff',
      title: 'Thêm nhân viên',
      body: 'Thêm kỹ thuật viên để phân phiếu và tính tiền công. Tạo tài khoản đăng nhập khi người đó cần dùng phần mềm: tiếp nhận, kỹ thuật viên, thủ kho, quản lý.',
      side: 'left',
    },
    {
      target: 'staff-list',
      title: 'Danh sách nhân viên',
      body: 'Người nghỉ việc thì bỏ chọn Đang làm, lịch sử phiếu và tiền công vẫn giữ.',
      side: 'top',
    },
  ],
};

const parts: TourDef = {
  id: 'parts',
  title: 'Kho linh kiện',
  screen: 'Kho linh kiện',
  summary: 'Thêm linh kiện, nhập kho, kiểm kê, xem lịch sử xuất nhập.',
  routes: ['/parts'],
  perms: ['stock.manage'],
  steps: [
    {
      target: 'parts-add',
      route: '/parts',
      title: 'Thêm linh kiện',
      body: 'Mã, tên, giá bán, mức tồn tối thiểu và số ngày bảo hành của linh kiện, ví dụ màn hình, pin, chân sạc.',
      side: 'left',
    },
    {
      target: 'parts-list',
      title: 'Tồn kho và nhập kho',
      body: 'Các nút cuối mỗi dòng: nhập kho (ghi giá vốn, nhà cung cấp), kiểm kê, lịch sử, sửa. Linh kiện sắp hết được báo ở Tổng quan.',
      side: 'top',
    },
    {
      target: 'parts-tabs',
      title: 'Lịch sử xuất nhập',
      body: 'Linh kiện xuất theo từng phiếu sửa; hủy hạng mục thì hoàn về kho. Mọi lần nhập, xuất, điều chỉnh đều ghi lại ở đây.',
      side: 'bottom',
    },
  ],
};

const intake: TourDef = {
  id: 'intake',
  title: 'Tiếp nhận máy',
  screen: 'Nhận máy',
  summary: 'Ghi khách, thiết bị, lỗi, tình trạng, mật khẩu, hẹn trả rồi in biên nhận.',
  routes: ['/jobs/new'],
  perms: ['job.create'],
  steps: [
    {
      target: 'intake-customer',
      route: '/jobs/new',
      title: 'Khách hàng',
      body: 'Gõ số điện thoại: khách cũ tự hiện tên và máy đã sửa trước đây.',
      side: 'bottom',
    },
    {
      target: 'intake-device',
      title: 'Thiết bị',
      body: 'Loại máy, hãng, model, IMEI hoặc số serial. IMEI dùng để tra bảo hành về sau.',
      side: 'bottom',
    },
    {
      target: 'intake-condition',
      title: 'Lỗi và tình trạng',
      body: 'Ghi lỗi khách báo, tình trạng bên ngoài (trầy, nứt, cấn móp), phụ kiện để lại và chụp ảnh lúc nhận để tránh tranh chấp khi trả máy.',
      side: 'top',
    },
    {
      target: 'intake-promise',
      title: 'Mật khẩu, hẹn trả, cọc',
      body: 'Mật khẩu máy chỉ lưu khi cần, được mã hóa và tự xóa khi trả máy. Đặt giờ hẹn trả, phân kỹ thuật viên, thu cọc nếu có.',
      side: 'top',
    },
    {
      target: 'intake-save',
      title: 'Lưu phiếu và in biên nhận',
      body: 'Bấm "Lưu phiếu". Chọn "In biên nhận" để in ngay biên nhận có mã QR đưa khách giữ.',
      side: 'bottom',
    },
  ],
};

const board: TourDef = {
  id: 'board',
  title: 'Bảng việc và xử lý phiếu',
  screen: 'Bảng việc',
  summary: 'Theo dõi máy theo từng bước, báo giá, ghi khách duyệt, xuất linh kiện, kiểm thử.',
  routes: ['/board'],
  perms: ['job.view'],
  steps: [
    {
      target: 'board-columns',
      route: '/board',
      title: 'Máy theo từng bước',
      body: 'Mỗi cột là một bước: đã nhận, đang kiểm tra, chờ khách duyệt, chờ linh kiện, đang sửa, kiểm thử, chờ trả. Thẻ đỏ là máy đã quá giờ hẹn trả. Bấm một thẻ để mở phiếu.',
      side: 'bottom',
    },
    {
      title: 'Xử lý một phiếu sửa',
      body: 'Trong phiếu: kỹ thuật viên ghi chẩn đoán và báo giá (linh kiện + công), tiếp nhận ghi khách đồng ý từng hạng mục, linh kiện được xuất từ kho, sửa xong thì kiểm thử rồi chuyển sang Chờ trả. Mọi lần đổi trạng thái đều ghi ai làm, lúc nào.',
    },
  ],
};

const jobs: TourDef = {
  id: 'jobs',
  title: 'Phiếu sửa, trả máy và bảo hành',
  screen: 'Phiếu sửa',
  summary: 'Tìm phiếu, trả máy thu tiền, tra bảo hành theo IMEI.',
  routes: ['/jobs'],
  perms: ['job.view'],
  steps: [
    {
      target: 'jobs-filters',
      route: '/jobs',
      title: 'Lọc phiếu',
      body: 'Đang xử lý, Trễ hẹn, Chờ trả, Chờ khách duyệt, Đã trả, Đã hủy. Khách tới lấy máy: mở tab Chờ trả.',
      side: 'bottom',
    },
    {
      target: 'jobs-search',
      title: 'Tìm phiếu',
      body: 'Tìm theo mã phiếu, tên khách, số điện thoại, IMEI hoặc model.',
      side: 'bottom',
    },
    {
      target: 'jobs-list',
      title: 'Trả máy, thu tiền',
      body: 'Mở phiếu đang Chờ trả, bấm "Trả máy": thu tiền mặt, chuyển khoản VietQR hoặc thẻ, ghi người nhận máy, in phiếu trả máy. Tiền mặt tự vào sổ quỹ, hoa hồng kỹ thuật viên được chốt.',
      side: 'top',
    },
    {
      target: 'jobs-warranty',
      title: 'Tra bảo hành',
      body: 'Khách mang máy quay lại: gõ IMEI hoặc số điện thoại để xem hạng mục còn bảo hành, rồi mở phiếu bảo hành nối với phiếu cũ.',
      side: 'bottom',
    },
    {
      target: 'jobs-new',
      optional: true,
      title: 'Tiếp nhận máy',
      body: 'Khách mang máy tới: bấm đây để tạo phiếu mới.',
      side: 'left',
    },
  ],
};

const customers: TourDef = {
  id: 'customers',
  title: 'Khách hàng và lịch sử sửa',
  screen: 'Danh bạ khách',
  summary: 'Tìm khách quen, ghi chú, lịch sử máy đã sửa, tổng chi tiêu.',
  routes: ['/customers'],
  perms: ['customer.manage'],
  steps: [
    {
      target: 'customers-search',
      route: '/customers',
      title: 'Tìm khách',
      body: 'Gõ số điện thoại hoặc tên. Khách được tự lưu khi tiếp nhận máy, nên thường không cần thêm tay.',
      side: 'bottom',
    },
    {
      target: 'customers-add',
      title: 'Thêm khách',
      body: 'Thêm trước khách quen hoặc khách là công ty hay gửi nhiều máy: số điện thoại, tên và ghi chú như cần xuất hóa đơn, gọi báo giá trước khi sửa.',
      side: 'left',
    },
    {
      target: 'customers-list',
      title: 'Danh sách khách',
      body: 'Số lần đến, tổng chi tiêu và lần gần nhất. Bấm một dòng để xem lịch sử sửa: máy nào, lỗi gì, kết quả, số tiền; bấm một phiếu để mở phiếu đó, tiện tra bảo hành.',
      side: 'top',
    },
  ],
};

const cash: TourDef = {
  id: 'cash',
  title: 'Thu chi và kiểm két',
  screen: 'Thu chi',
  summary: 'Sổ quỹ tiền mặt, phiếu thu chi khác, kiểm két cuối ngày.',
  routes: ['/cash'],
  perms: ['cash.manage'],
  steps: [
    {
      target: 'cash-book',
      route: '/cash',
      title: 'Sổ quỹ tiền mặt',
      body: 'Tiền mặt thu cọc và trả máy tự vào sổ quỹ. Tồn đầu, thu, chi và tồn cuối của từng ngày.',
      side: 'right',
    },
    {
      target: 'cash-entry',
      title: 'Phiếu thu, phiếu chi',
      body: 'Ghi các khoản khác: tiền mặt bằng, điện nước, mua dụng cụ, nhập linh kiện trả tiền mặt.',
      side: 'bottom',
    },
    {
      target: 'cash-count',
      title: 'Kiểm két',
      body: 'Cuối ngày đếm tiền thật trong két, phần mềm báo thừa hoặc thiếu so với sổ.',
      side: 'bottom',
    },
  ],
};

const reports: TourDef = {
  id: 'reports',
  title: 'Báo cáo',
  screen: 'Báo cáo',
  summary: 'Doanh thu, lãi gộp, máy đã trả, tỉ lệ đúng hẹn, xuất Excel.',
  routes: ['/dashboard'],
  perms: ['report.view'],
  steps: [
    {
      target: 'reports-period',
      route: '/dashboard',
      title: 'Chọn khoảng ngày',
      body: 'Báo cáo nằm ở cuối màn Tổng quan: chọn hôm nay, tuần này, tháng này, tháng trước hoặc khoảng tùy ý.',
      side: 'bottom',
    },
    {
      target: 'reports-stats',
      optional: true,
      title: 'Số liệu tổng',
      body: 'Doanh thu, lãi gộp (doanh thu trừ giá vốn linh kiện), số máy đã trả và tỉ lệ trả đúng hẹn. Bên dưới là doanh thu theo ngày, theo kỹ thuật viên, linh kiện dùng nhiều, bảo hành.',
      side: 'bottom',
    },
    {
      target: 'reports-export',
      title: 'Xuất Excel',
      body: 'Tải báo cáo về máy để gửi kế toán hoặc lưu trữ.',
      side: 'left',
    },
  ],
};

const payroll: TourDef = {
  id: 'payroll',
  title: 'Tiền công kỹ thuật viên',
  screen: 'Tiền công',
  summary: 'Hoa hồng theo phiếu, lương cứng, thưởng, phạt, tạm ứng, chốt kỳ.',
  routes: ['/payroll'],
  steps: [
    {
      target: 'payroll-period',
      route: '/payroll',
      title: 'Chọn kỳ',
      body: 'Chọn tháng hoặc khoảng ngày cần xem tiền công.',
      side: 'bottom',
    },
    {
      target: 'payroll-table',
      optional: true,
      title: 'Tiền công từng người',
      body: 'Còn nhận = hoa hồng + thưởng + lương cứng − phạt − tạm ứng. Hoa hồng chốt trên từng dòng công lúc trả máy. Kỹ thuật viên chỉ thấy tiền công của mình.',
      side: 'top',
    },
  ],
};

const appearance: TourDef = {
  id: 'appearance',
  title: 'Giao diện và ngôn ngữ',
  summary: 'Tiếng Việt / English, chế độ tối, màu chủ đạo, menu ngang hoặc dọc.',
  routes: ['/settings'],
  steps: [
    {
      target: 'lang-switch',
      route: '/settings',
      title: 'Ngôn ngữ',
      body: 'Đổi giữa tiếng Việt và English. Lưu riêng trên máy này.',
      side: 'bottom',
    },
    {
      target: 'settings-tabs',
      title: 'Giao diện',
      body: 'Tab "Giao diện & ngôn ngữ": chế độ sáng / tối, màu chủ đạo, màu nền menu, menu ngang hoặc dọc, bật tắt hướng dẫn.',
      side: 'bottom',
    },
    {
      target: 'settings-appearance',
      optional: true,
      title: 'Tùy chỉnh giao diện',
      body: 'Đổi xong áp dụng ngay, lưu riêng trên từng máy.',
      side: 'top',
    },
  ],
};

// Chưa có tour "Có gì mới": 0.1.0 là bản đầu tiên. Bản sau thêm TourDef với whatsNewVersion (xem docs/onboarding.md).
export const TOURS: TourDef[] = [welcome, shop, services, staff, parts, intake, board, jobs, customers, cash, reports, payroll, appearance];

/**
 * Hành trình đầy đủ theo đường đi của một chiếc máy trong tiệm sửa: cài đặt tiệm → bảng giá công → nhân viên
 * → kho linh kiện → nhận máy → bảng việc (xử lý phiếu) → phiếu sửa (trả máy, bảo hành) → khách hàng → thu chi → báo cáo
 * → tiền công.
 * Màn người dùng không có quyền thì tự bỏ qua (kỹ thuật viên: Tổng quan → Bảng việc → Phiếu sửa → Tiền công).
 */
export const FULL_JOURNEY: JourneyDef = {
  id: 'journey-full',
  title: 'Hướng dẫn đầy đủ',
  summary: 'Đi lần lượt qua các màn chính, từ cài đặt tiệm, bảng giá công, kho linh kiện tới nhận máy, sửa, trả máy và xem báo cáo.',
  tourIds: ['welcome', 'shop', 'services', 'staff', 'parts', 'intake', 'board', 'jobs', 'customers', 'cash', 'reports', 'payroll'],
  autoStartRoles: ['owner'],
};
export const JOURNEYS: JourneyDef[] = [FULL_JOURNEY];

/** Checklist người mới (chỉ hiện cho chủ tiệm, xem CHECKLIST_PERM). */
export const CHECKLIST: ChecklistItemDef[] = [
  { id: 'shop-info', title: 'Điền thông tin tiệm', tourId: 'shop', fact: 'shopInfo' },
  { id: 'services', title: 'Lập bảng giá công', tourId: 'services', fact: 'hasService' },
  { id: 'parts', title: 'Thêm linh kiện và nhập kho', tourId: 'parts', fact: 'hasStock' },
  { id: 'first-job', title: 'Tiếp nhận máy đầu tiên', tourId: 'intake', fact: 'hasJob' },
  { id: 'first-delivery', title: 'Trả máy, thu tiền lần đầu', tourId: 'jobs', fact: 'hasDelivered' },
  { id: 'payroll', title: 'Xem tiền công kỹ thuật viên', tourId: 'payroll', events: ['visit:/payroll'] },
];

/** Quyền cần có để thấy checklist người mới (chủ tiệm). */
export const CHECKLIST_PERM = 'settings.manage';
