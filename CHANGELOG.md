# Nhật ký Phiên bản (CHANGELOG) — QLThuVien

## [v1.1.0] — Rà soát Bảo mật, Tách tầng Parnas, Hết hạn Đặt trước & Đồng bộ Tài liệu
- **Bảo mật phân quyền (RBAC):**
  - Giới hạn API tạo/khóa tài khoản (`POST /api/users`, `PATCH /api/users/:id/status`) chỉ dành riêng cho Quản trị viên (`ADMIN`), kiểm tra 2 lớp tại Route và `UserService`.
  - Ẩn nút thêm tài khoản với Thủ thư trên giao diện `UsersPage` (chế độ chỉ xem danh sách bạn đọc).
  - Hạn chế `GET /api/reports/summary` và tab Dashboard chỉ dành cho Thủ thư & Admin (`staffOnly`).
- **Tách tầng Parnas & Giao dịch Nguyên tử:**
  - Chuyển `getTodayIso()` sang `src/server/domain/dateUtils.ts`, xóa hoàn toàn phụ thuộc vào `sqlite` khỏi `domain/` và `services/` (kiểm chứng bằng `architecture.test.ts`).
  - Bổ sung `IUnitOfWork` / `SqliteUnitOfWork` (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`) bọc các thao tác ghi đa bảng trong `LoanService`, `ReservationService`, `BookService`.
  - Chuẩn hóa sinh mã phiếu mượn tuần tự `PM-YYYY-NNNN` và mã vạch bản sao `TLU-BK-NNN` qua `codeFormat.ts`.
- **Hết hạn Đặt trước & Điều phối Hàng đợi:**
  - Thêm cột `reservations.held_copy_id` và cơ chế *lazy expiration* (`expireStaleReservations()`) chạy khi khởi động và trước các request `/api`: tự chuyển phiếu `PENDING` quá 30 ngày / `READY` quá 3 ngày sang `EXPIRED`.
  - Khi phiếu `READY` hết hạn hoặc bị hủy, hàm `releaseOrPromoteCopy()` tự động chuyển bản sao cho bạn đọc `PENDING` kế tiếp hoặc trả về `AVAILABLE`.
- **Chuẩn hóa 3NF nghiêm ngặt & Kịch bản Demo:**
  - Loại bỏ cột dư thừa `fines.reader_id` (suy xuất qua `loan_id -> loans.reader_id`).
  - Bỏ trạng thái `OVERDUE` lưu cứng ở `loans.status` (suy diễn bằng `status = 'ACTIVE' AND due_date < today`).
  - Bỏ `'LOST'` khỏi `book_copies.condition` (mất sách biểu diễn qua `book_copies.status = 'LOST'`).
  - Bổ sung script `npm run seed:reset` (xóa file `.db` cũ trước khi tạo lại) và `npm run demo`.
- **Thiết kế Giao diện (`ui-ux-pro-max`) & Dữ liệu mẫu mở rộng:**
  - Tích hợp skill `ui-ux-pro-max` vào `.agents/skills/ui-ux-pro-max/` và sinh hệ thống thiết kế **Swiss Modernism 2.0** tại `design-system/qlthuvien/` (`MASTER.md`, `tokens.css`, `tokens.json`, `preview.html`).
  - Thiết kế lại toàn bộ 7 trang React (`LoginPage`, `DashboardPage`, `BooksPage`, `LoansPage`, `ReservationsPage`, `FinesPage`, `UsersPage`), thêm component `Modal` chuẩn accessibility, biểu đồ SVG Donut & thanh thể loại, avatar theo vai trò và responsive mobile drawer.
  - Mở rộng bộ dữ liệu seed lên **20 người dùng** (2 Admin, 3 Thủ thư, 15 Bạn đọc trong đó `sv15` ở trạng thái `LOCKED`), **12 đầu sách / 36 bản sao**, **14 phiếu mượn**, **4 đặt trước**, **4 phí phạt**, **10 nhật ký thao tác**.
- **Kiểm thử & Tài liệu:**
  - Mở rộng từ 40 lên **60/60 tests PASS** (9 test files), đạt **86.45% Statements** và **81.20% Branch** toàn server (`services/` tăng từ 49.05% lên **79.24% Branch**, `reservationService.ts` đạt **88.23% Branch**).
  - Thống nhất mã Use Case chuẩn `UC-00`..`UC-12` trên toàn bộ tài liệu, PlantUML `.puml`, sơ đồ Swimlane thật và `presentation.html`.

## [v1.0.0] — Bản phát hành Đầu tiên
- Khởi tạo ứng dụng Web Quản lý Thư viện 4 tầng, CSDL SQLite 8 bảng, TDD cho `FineCalculator` (`8cf9ed4` → `b12c001` → `a6ad0e5`), 40/40 test PASS (82.63% Statements, 69.65% Branch), giao diện React 7 màn hình và bộ hồ sơ bảo vệ 6 phần.
