# HOLO Repair — ghi chú cho Claude

- Phần mềm tiệm sửa điện thoại, máy tính, điện tử. Lõi là **phiếu việc nhiều trạng thái** (nhận máy → kiểm tra → báo giá chờ khách duyệt → chờ linh kiện / đang sửa → kiểm thử → chờ trả → đã trả, hoặc hủy), làm khuôn cho HOLO Laundry, Tailor, Maintenance, Cleaning. Nghiệp vụ và mã quy tắc (BR, TC) ở `docs/02-dac-ta.md`; test đặt tên theo mã quy tắc (`tests/jobs.test.ts`).
- Trạng thái, bảng chuyển (`JOB_FLOW`), schema Zod và DTO phiếu: `packages/shared/src/repair.ts`; báo cáo, thu chi, tiền công: `repair2.ts`. Nghiệp vụ phiếu: `apps/server/src/app/jobs.ts`; kho: `app/parts.ts`.
- Mọi đổi trạng thái gửi kèm `from` (trạng thái đang thấy), lệch thì 409 STALE. Mọi thao tác tạo chứng từ có `clientKey` chống gửi trùng. Mọi thay đổi ghi `job_events` (chỉ thêm). Phiếu đã trả không sửa: điều chỉnh bằng hoàn tiền hoặc phiếu bảo hành.
- Mật khẩu máy khách mã hóa bằng `encryptSecret` (core/crypto.ts), không trả về trong DTO, xóa khi trả máy hoặc hủy.
- Monorepo pnpm: `apps/server` (Fastify 5 + node:sqlite), `apps/web` (React 19 + Vite 7 + Tailwind 4), `packages/shared` (alias `@repair/shared`). Dựng từ HOLO Salon theo khuôn `D:/ai_code/content_holoai/docs/KHUON-DU-AN.md`.
- Node 26 portable trên máy dev: `export PATH="/d/ai_code/pos_local/.tools/node:$PATH"` (dạng `D:/` không chạy trong Git Bash). Test chạy bằng `pnpm exec vitest run`, không dùng npx.
- Kiểm tra trước khi commit: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- Giao diện tiếng Việt qua `t()`; câu mới phải có bản tiếng Anh: `node scripts/i18n.mjs missing thieu.json` rồi `merge`. Nhãn trong shared (trạng thái, loại máy) và thông báo lỗi máy chủ cũng cần bản dịch (mẫu `{a}` cho câu có biến).
- Mọi route API nằm trong `apps/server/src/http/routes.ts`; kiểm quyền bằng `requirePerm` (`app/perm.ts`) theo bảng quyền `packages/shared/src/roles.ts`.
- Tiền lưu số nguyên đồng. Thời gian lưu mili-giây UTC. Không dùng font-weight 800 (dùng 700).
- Migration chỉ thêm mới trong `db/migrations.ts`, không sửa migration đã phát hành (0001, 0002 chưa phát hành).
- Máy chủ đọc `index.html` một lần lúc khởi động: build lại web thì phải khởi động lại máy chủ.
- Dữ liệu mẫu: `node scripts/demo.mjs <địa chỉ> <file ghi tài khoản>` trên thư mục dữ liệu trống; mật khẩu chỉ ghi vào file.
- Tài liệu sản phẩm: `docs/`.
