# Nhật ký Phiên bản (CHANGELOG) — QLThuVien

## [v1.3.1] — Sửa lỗi nghiệp vụ, bảo mật và bổ sung Khôi phục dữ liệu
- **Lưu thông:**
  - Gia hạn không còn nhận ngày `today` do client gửi (trước đây bạn đọc gửi ngày giả để gia hạn phiếu đã quá hạn).
  - Bỏ ràng buộc cứng `renew_count <= 2` trong CSDL (tự nâng cấp DB cũ), nên số lần gia hạn tối đa do `system_settings` quyết định mà không còn lỗi 500; giao diện hiển thị `x/<tối đa>` theo cấu hình.
  - Kiểm tra ngày nghiệp vụ: ngày phải tồn tại trên lịch, không ở tương lai, ngày trả không trước ngày mượn; tham số lọc `status`/`role` và id trên URL được kiểm tra (400).
  - Yêu cầu mượn online quá **3 ngày** chưa duyệt sẽ tự hủy và trả bản sao về kệ/hàng đợi; khi duyệt, hệ thống kiểm tra lại thẻ, phí phạt và sách quá hạn.
  - Bản sao trả về tình trạng `DAMAGED` không được tính khả dụng, không cho mượn và không giao cho người đặt trước cho tới khi sửa xong.
  - Chỉ Bạn đọc (quyền `RESERVATION_CREATE`) được đặt trước; chặn tài khoản khóa, thẻ hết hạn, còn phí phạt.
- **Bảo mật:**
  - Đăng nhập so khớp mật khẩu trước khi báo tài khoản bị khóa (không còn lộ trạng thái tài khoản cho người lạ); giới hạn 5 lần sai / 15 phút (429) và 10 lượt đăng ký / giờ / IP.
  - Bỏ khóa JWT viết cứng; đọc `JWT_SECRET` từ môi trường hoặc file `.env` (xem `.env.example`), nếu thiếu thì dùng khóa ngẫu nhiên kèm cảnh báo.
  - Thêm cột `users.token_version`: đổi hoặc đặt lại mật khẩu thu hồi mọi phiên cũ (đổi mật khẩu cấp token mới cho phiên hiện tại).
  - Xuất CSV chống Formula Injection; thu/miễn phí phạt chạy trong giao dịch `UnitOfWork`.
- **Hệ thống:**
  - Sao lưu đầy đủ 9 bảng (`format_version: 2`, toàn bộ nhật ký, không chứa mật khẩu) và **Khôi phục từ file** (`POST /api/settings/restore`) trong một giao dịch: tài khoản hiện có giữ mật khẩu, mọi phiên bị thu hồi.
  - API không tồn tại trả JSON 404; JSON sai cú pháp/quá lớn trả 400/413; dọn đặt trước hết hạn chỉ mở giao dịch ghi khi có bản ghi cần xử lý.
  - Đường dẫn `schema.sql`, CSDL và `dist/client` tính từ thư mục dự án, nên chạy máy chủ từ thư mục khác vẫn hoạt động.
  - Giao diện tự về màn hình đăng nhập khi phiên hết hạn hoặc bị thu hồi.
- **Kiểm thử & Tài liệu:** thêm `tests/integration/bugfixes.test.ts` (**14/14 files, 128/128 tests PASS**, **94.2% Statements**, **97.95% Functions**); thêm `README.md` ở thư mục gốc; sửa các link tài liệu tuyệt đối `file:///` thành link tương đối; bỏ theo dõi `__pycache__`.

## [v1.3.0] — Hoàn thiện 5 Quy trình Cốt lõi, 130 Đầu sách 100% Ảnh bìa, Giao diện Đăng nhập Mới & Đồng bộ Hồ sơ
- **Mở rộng Kho sách & Ảnh bìa 100%:**
  - Bổ sung **100 đầu sách nổi tiếng** chia đều 10 quyển/thể loại cho đủ 10 thể loại (tổng **130 đầu sách** có ISBN duy nhất, **350 bản sao** `TLU-BK-001..350`).
  - Tạo [bookCoverSvg.ts](../src/server/domain/bookCoverSvg.ts) trong `domain/` cùng endpoint công khai `GET /api/books/:id/cover.svg`; kết hợp bìa OpenLibrary (khi online) + tự gán `/api/books/:id/cover.svg` (kể cả khi thêm sách mới và `onError` fallback offline), bảo đảm `130/130` sách luôn có ảnh bìa (`empty_cover = 0`).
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
