# Nhật ký Phiên bản (CHANGELOG) — QLThuVien

## [v1.3.0] — Hoàn thiện 5 Quy trình Cốt lõi, 130 Đầu sách 100% Ảnh bìa, Giao diện Đăng nhập Mới & Đồng bộ Hồ sơ
- **Mở rộng Kho sách & Ảnh bìa 100%:**
  - Bổ sung **100 đầu sách nổi tiếng** chia đều 10 quyển/thể loại cho đủ 10 thể loại (tổng **130 đầu sách** có ISBN duy nhất, **350 bản sao** `TLU-BK-001..350`).
  - Tạo [bookCoverSvg.ts](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/src/server/domain/bookCoverSvg.ts) trong `domain/` cùng endpoint công khai `GET /api/books/:id/cover.svg`; kết hợp bìa OpenLibrary (khi online) + tự gán `/api/books/:id/cover.svg` (kể cả khi thêm sách mới và `onError` fallback offline), bảo đảm `130/130` sách luôn có ảnh bìa (`empty_cover = 0`).
  - Nâng cấp `BooksPage.tsx` hiển thị bìa đứng `2:3` ở cả chế độ Lưới, Bảng, Modal chi tiết và thêm phân trang (`24 / 48 / 130` đầu sách mỗi trang).
- **Hoàn thiện 5 Quy trình Cốt lõi & 4 Tác nhân (32 quyền RBAC):**
  - Thêm vai trò **Khách (OPAC công khai)** qua `GET /api/books/public-highlights`.
  - Quy trình **Mượn sách Online 4 bước** (`REQUESTED` giữ tạm bản sao → Bạn đọc hủy / Thủ thư từ chối hoàn kho / Duyệt `ACTIVE`).
  - **Quầy Quét Mã Nhanh** (`quick-issue` và `scan-return-preview`), **Thông báo nhắc hạn/nợ phạt** (`/api/notifications`), **In biên lai phí phạt**.
  - Kiểm soát thời hạn thẻ độc giả `card_expires_at` + Gia hạn thẻ `+1` năm; biên mục giá bìa `cover_price`, thanh lý bản sao `DISPOSED` và tính đền bù hư hỏng/mất theo `% giá bìa`.
  - Bổ sung bảng thứ 9 **`system_settings`** (10 tham số động), trang **Quy định & Sao lưu** (`GET /api/settings/backup` xuất JSON an toàn) và xuất báo cáo CSV.
- **Giao diện Đăng nhập & Kiến trúc:**
  - Thiết kế lại `LoginPage.tsx` và `styles.css`: loại bỏ các hộp thông tin kỹ thuật và lưới ô vuông cũ, chuyển sang nền phòng đọc thư viện xanh than kết hợp giấy ngà ấm và minh họa vector kiến trúc thư viện.
- **Kiểm thử & Tài liệu:**
  - Nâng bộ kiểm thử tự động lên **13/13 test files, 111/111 tests PASS** (**89.85% Statements**, **98.27% Functions**).
  - Đồng bộ toàn bộ 18 tệp trong `docs/` gồm Markdown, `.puml`, Word `.docx`, Excel 111 Test Cases, và bộ Slide thuyết trình 18 trang (`presentation.html` + `QLThuVien-Bao-ve-BTL.pptx`).

## [v1.2.0] — Đăng ký Bạn đọc, Bảo mật Anti-Exposure, 320 Người dùng & 100 Test Cases
- Thêm luồng tự đăng ký bạn đọc `POST /api/auth/register` (cấp mã thẻ tuần tự `BD-NNNN`, hỗ trợ đăng nhập bằng `username`, `email` hoặc `member_code`).
- Thực thi 5 nguyên tắc Anti-Exposure chống lộ mật khẩu/`password_hash` trên HTML/JS/JSON và cấm `SELECT * FROM users` (kiểm chứng tự động trong `authSecurity.test.ts`).
- Mở rộng seed lên **320 người dùng** (`5` Admin, `15` Thủ thư, `300` Bạn đọc với `13` tài khoản `LOCKED`) và **30 đầu sách / 90 bản sao**.
- Viết Master Test Plan & **100 Test Cases (`TC-001`..`TC-100`)** kèm file Excel báo cáo `QLThuVien-TestPlan-100-TestCases.xlsx` (`12/12` files, `100/100` tests PASS).

## [v1.1.0] — Rà soát Bảo mật, Tách tầng Parnas, Hết hạn Đặt trước & Chuẩn hóa 3NF
- Giới hạn tạo/khóa tài khoản chỉ cho `ADMIN` ở cả Route và `UserService`; hạn chế Dashboard cho Nhân sự thư viện.
- Chuyển `getTodayIso()` sang `src/server/domain/dateUtils.ts`, tách `0%` phụ thuộc SQLite khỏi `domain/` và `services/` (`architecture.test.ts`).
- Bổ sung `SqliteUnitOfWork` (`BEGIN IMMEDIATE` / `SAVEPOINT`), `reservations.held_copy_id` và *lazy expiration* (`expireStaleReservations`).
- Chuẩn hóa 3NF (loại `fines.reader_id`, bỏ `OVERDUE` lưu cứng, bỏ `'LOST'` khỏi `condition`), thêm `seed:reset` & `demo`, áp dụng **Swiss Modernism 2.0** (`ui-ux-pro-max`).

## [v1.0.0] — Bản phát hành Đầu tiên
- Khởi tạo ứng dụng Web Quản lý Thư viện 4 tầng, CSDL SQLite 8 bảng, TDD cho `FineCalculator` (`8cf9ed4` → `b12c001` → `a6ad0e5`), 40/40 test PASS (82.63% Statements), giao diện React và hồ sơ bảo vệ 6 phần.
