# Phần 1: Phân tích Đề tài — Hệ thống Quản lý Thư viện Web (`QLThuVien v1.3.0`)

## 1.1. Bối cảnh và Đặt vấn đề
Tại các thư viện đại học (như Thư viện Trường Đại học Thăng Long), hoạt động quản trị thư viện xoay quanh **5 quy trình cốt lõi**: (1) Quản lý tài khoản & Thẻ độc giả, (2) Quản lý danh mục & Kho bản sao sách, (3) Tra cứu OPAC & Đặt giữ sách, (4) Quy trình Mượn sách (4 bước kiểm soát), và (5) Quy trình Gia hạn, Trả sách & Xử lý vi phạm. Nếu thực hiện thủ công bằng sổ sách hoặc bảng tính rời rạc sẽ phát sinh nhiều bất cập:
- Bạn đọc và khách vãng lai khó tra cứu nhanh trạng thái sách thực tế còn sẵn trên kệ hay đã có người mượn.
- Thủ thư tốn thời gian kiểm tra thủ công số sách đang mượn, thời hạn thẻ độc giả (`card_expires_at`), phiếu quá hạn, phí phạt chưa đóng và tịnh tiến ngày lễ/Chủ nhật khi tính tiền phạt.
- Dễ xảy ra lệch tồn kho giữa yêu cầu mượn trực tuyến, hàng đợi đặt trước (`PENDING` / `READY` giữ chỗ 3 ngày) và tình trạng hư hỏng/mất sách.
- Nếu mã nguồn viết dồn logic SQL lẫn nghiệp vụ hoặc trả `password_hash` về frontend, hệ thống vừa mất an toàn bảo mật vừa tốn chi phí khi đổi CSDL (Parnas).

## 1.2. Mục tiêu và Phạm vi Dự án (Scope)

### Trong phạm vi (In-Scope — 5 Quy trình Cốt lõi & 4 Tác nhân)
- **Tài khoản, Thẻ độc giả & Phân quyền 4 Tác nhân (32 quyền RBAC):**
  - *Khách (Guest)* xem Trang chủ OPAC công khai (`GET /api/books/public-highlights`), tra cứu 130 đầu sách có ảnh bìa và tự đăng ký thẻ bạn đọc (`POST /api/auth/register` cấp mã tuần tự `BD-NNNN`).
  - *Bạn đọc (`READER` — 7 quyền)*, *Thủ thư (`LIBRARIAN` — 24 quyền)*, *Quản trị viên (`ADMIN` — 32 quyền)* phân tách chặt chẽ; kiểm soát `card_expires_at` (chặn mượn khi thẻ hết hạn và cho phép Thủ thư gia hạn thẻ `+1` năm).
- **Quản lý danh mục & Kho bản sao (Cataloging):** Phân tách *Đầu sách (`books` — 130 đầu sách / 10 thể loại, 100% có `cover_url` kết hợp OpenLibrary + bìa vector SVG nội bộ `/api/books/:id/cover.svg`, giá bìa `cover_price`, vị trí kệ, phân trang `24/48/130`)* và *Bản sao vật lý (`book_copies` — 350 bản sao `TLU-BK-001..350`)*; hỗ trợ nhập bản sao mới và thanh lý (`DISPOSED`) hoặc báo mất (`LOST`).
- **Tra cứu OPAC & Đặt giữ sách (`Reservation`):** Tra cứu theo từ khóa/thể loại/trạng thái còn sách; đặt trước khi hết bản sao khả dụng (`PENDING` 30 ngày); tự động giữ chỗ `READY` 3 ngày kèm `held_copy_id`, `queue_position`, `held_barcode`, cơ chế *lazy expiration* `EXPIRED` và tự động nhường người kế tiếp khi hết hạn hoặc hủy.
- **Quy trình Mượn sách 4 bước (Tại quầy, Online & Quét mã nhanh):** Bạn đọc gửi yêu cầu mượn online (`REQUESTED`) hoặc Thủ thư quét mã thẻ + mã vạch tại quầy (`quick-issue`); hệ thống đối chiếu điều kiện mượn (`ACTIVE`, `card_expires_at >= today`, `< max_active_loans (5)` cuốn, 0 quá hạn, 0 nợ phạt, bản sao sẵn sàng); lưu phiếu tuần tự `PM-YYYY-NNNN` (hạn `14` ngày) và trừ tồn kho nguyên tử trong `IUnitOfWork`.
- **Gia hạn, Trả sách, Phí phạt, Cấu hình & Sao lưu:** Gia hạn trực tuyến `+7` ngày (tối đa `2` lần); trả sách có xem trước tiền phạt (tịnh tiến Chủ nhật & ngày lễ VN, lũy tiến `5.000đ / 10.000đ / 15.000đ` mỗi ngày, trần `200.000đ`) + bồi thường hư hỏng/mất theo `% giá bìa`; thu/miễn phạt kèm in biên lai; cảnh báo `/api/notifications`; Dashboard KPI + xuất CSV; Admin cấu hình động 10 tham số (`system_settings`) và sao lưu toàn bộ CSDL ra JSON an toàn.

### Ngoài phạm vi (Out-of-Scope)
- Thanh toán trực tuyến qua cổng ngân hàng/VNPay (thu phí thực hiện xác nhận tại quầy và xuất biên lai in).
- Đọc nội dung toàn văn eBook/DRM và tích hợp đầu đọc phần cứng chuyên dụng ngoài trình duyệt.

---

## 1.3. Lựa chọn & Biện minh Mô hình Tiến trình (Chương 1–2)
Nhóm lựa chọn mô hình **Lặp & Tăng trưởng kết hợp Agile/Scrum và TDD**:
1. **Lý do chọn:** Nghiệp vụ thư viện gồm nhiều luật chi tiết dễ phát sinh tinh chỉnh theo phản hồi (miễn ngày lễ, hết hạn giữ chỗ đặt trước, quy trình mượn online 4 bước, tính đền bù `% giá bìa`, bổ sung 100 đầu sách kèm ảnh bìa). Mô hình Thác nước (Waterfall) khó thích nghi nhanh và dồn rủi ro tích hợp xuống cuối.
2. **Cách áp dụng trong dự án:**
   - **Vòng 1 (`v1.0.0`):** Khởi tạo lược đồ 3NF, TDD cho `FineCalculator` (`Red → Green → Refactor`), Backend & UI 7 màn hình.
   - **Vòng 2 (`v1.1.0`):** Rà soát bảo mật RBAC, tách tầng Parnas 0% SQLite khỏi Domain/Services, chuẩn hóa 3NF nghiêm ngặt, *lazy expiration*, giao diện Swiss Modernism 2.0.
   - **Vòng 3 (`v1.2.0`):** Bổ sung đăng ký bạn đọc `BD-NNNN`, thực thi 5 nguyên tắc Anti-Exposure chống lộ mật khẩu, mở rộng 320 tài khoản & Master Test Plan 100 TC + Excel.
   - **Vòng 4 (`v1.3.0`):** Hoàn thiện 5 quy trình cốt lõi (OPAC Khách, mượn online 4 bước, hạn thẻ, thanh lý & `% giá bìa`, Quầy Quét Mã Nhanh, thông báo, `system_settings` + sao lưu JSON), mở rộng **130 đầu sách 100% ảnh bìa (OpenLibrary + SVG fallback)** / **350 bản sao**, thiết kế lại background đăng nhập học thuật, nâng bộ test tự động lên **111/111 ca PASS**.

---

## 1.4. Đặc tả Yêu cầu (SRS) & Phân loại MoSCoW (Chương 4)

### Yêu cầu Chức năng (Functional Requirements)
| Mã YC | Tên yêu cầu | Tác nhân | Mức MoSCoW |
|---|---|---|---|
| **FR-01** | Đăng nhập (`username`/`email`/`member_code`), đăng ký bạn đọc `BD-NNNN`, JWT & phân quyền 4 tác nhân (32 quyền RBAC) | Tất cả / Khách | **Must** |
| **FR-02** | Trang chủ OPAC công khai, tra cứu/lọc 130 đầu sách theo tên, tác giả, ISBN, thể loại, ảnh bìa 2:3 & phân trang | Khách, Bạn đọc, Thủ thư | **Must** |
| **FR-03** | Biên mục đầu sách (`cover_url`, `cover_price`, vị trí kệ), bổ sung & thanh lý (`DISPOSED`/`LOST`) 350 bản sao vật lý | Thủ thư / Admin | **Must** |
| **FR-04** | Lập phiếu mượn 4 bước: Bạn đọc gửi yêu cầu online (`REQUESTED`) hoặc Thủ thư duyệt / Quét mã nhanh tại quầy (`UC-11`) | Bạn đọc / Thủ thư | **Must** |
| **FR-05** | Gia hạn phiếu mượn trực tuyến (+7 ngày, tối đa 2 lần, chặn khi quá hạn hoặc có đặt trước) | Bạn đọc / Thủ thư | **Must** |
| **FR-06** | Trả sách, xem trước & tự động tính phí phạt (lũy tiến + lễ/Chủ nhật) + đền bù hư hỏng/mất `% giá bìa` | Thủ thư / Admin | **Must** |
| **FR-07** | Đặt trước khi hết bản sao, `queue_position`, giữ chỗ 3 ngày (`READY`), tự hết hạn & nhường hàng đợi | Bạn đọc / Thủ thư | **Should** |
| **FR-08** | Thu phí / miễn giảm phí phạt & in biên lai xác nhận tại quầy | Thủ thư / Admin | **Should** |
| **FR-09** | Quản trị 320 tài khoản (tạo mới, đổi vai trò hiệu lực ngay, khóa/mở khóa, reset MK) & gia hạn thẻ bạn đọc | **Admin / Thủ thư** | **Should** |
| **FR-10** | Dashboard KPI, biểu đồ, xuất CSV, nhật ký `audit_logs`, cấu hình động `system_settings` & sao lưu JSON | **Thủ thư / Admin** | **Could** |
| **FR-11** | Bạn đọc xem phiếu mượn, đặt trước, phí phạt cá nhân, cảnh báo thông báo & tự sửa hồ sơ/đổi mật khẩu | Bạn đọc | **Must** |

### Yêu cầu Phi chức năng (Non-Functional Requirements)
| Mã YC | Nhóm | Mô tả chi tiết |
|---|---|---|
| **NFR-01** | Bảo mật & Anti-Exposure | Mật khẩu băm 1 chiều `bcryptjs` (cost 10), xác thực JWT Bearer + kiểm tra trạng thái DB, RBAC 2 lớp (Route + Service); 5 nguyên tắc chống lộ mật khẩu/`password_hash` trên HTML/JS/JSON và cấm `SELECT * FROM users` (`authSecurity.test.ts`). |
| **NFR-02** | Toàn vẹn Dữ liệu & ACID | CSDL SQLite bật `PRAGMA foreign_keys = ON`, **9 bảng chuẩn hóa 3NF** (`schema.sql`); mọi nghiệp vụ ghi nhiều bảng bọc trong `IUnitOfWork` (`BEGIN IMMEDIATE`), mã phiếu tuần tự `PM-YYYY-NNNN` + `UNIQUE`. |
| **NFR-03** | Kiến trúc Parnas & Ảnh bìa | Tách hoàn toàn `domain/` (kể cả `bookCoverSvg.ts`, `dateUtils.ts`) và `services/` khỏi `node:sqlite` (`architecture.test.ts`); giao diện hiển thị 100% ảnh bìa (kèm SVG fallback nội bộ hoạt động cả khi offline). |
| **NFR-04** | Kiểm thử & Tự động hóa CI | Tháp kiểm thử 3 lớp đạt **13/13 file, 111/111 tests PASS**, **89,85% Statements / 98,27% Functions** (`vitest --coverage`) và kiểm tra tự động qua GitHub Actions. |

---

## 1.5. Ma trận Truy xuất Yêu cầu (RTM — Chương 4 & 5)
| ID Yêu cầu | Use Case | Module mã nguồn | Test Case kiểm chứng | Trạng thái |
|---|---|---|---|---|
| FR-01 | UC-00 | `authService.ts`, `middleware/auth.ts`, `permissions.ts` | `authSecurity.test.ts`, `permissions.test.ts`, `api.test.ts` | Đạt |
| FR-02 | UC-01 | `bookService.ts`, `bookCoverSvg.ts`, `bookRoutes.ts` | `api.test.ts`, `extendedFeatures.test.ts` (`TC-101`, `TC-107`, `TC-111`) | Đạt |
| FR-03 | UC-08 | `bookService.ts`, `bookRepo.ts`, `codeFormat.ts` | `codeFormat.test.ts`, `bookReportService.test.ts`, `extendedFeatures.test.ts` | Đạt |
| FR-04 | UC-05, UC-11 | `loanPolicy.ts`, `loanService.ts`, `unitOfWork.ts` | `loanPolicy.test.ts`, `loanService.test.ts`, `extendedFeatures.test.ts` | Đạt |
| FR-05 | UC-03 | `loanPolicy.ts`, `loanService.ts` | `loanPolicy.test.ts`, `loanService.test.ts`, `api.test.ts` | Đạt |
| FR-06 | UC-06, UC-12 | `fineCalculator.ts`, `loanService.ts`, `settingsService.ts` | `fineCalculator.test.ts` (14 TC), `loanService.test.ts`, `extendedFeatures.test.ts` | Đạt |
| FR-07 | UC-02 | `reservationService.ts`, `reservationQueue.ts` | `reservationService.test.ts`, `api.test.ts`, `extendedFeatures.test.ts` | Đạt |
| FR-08 | UC-07 | `fineService.ts`, `fineRepo.ts` | `fineUserService.test.ts`, `api.test.ts` | Đạt |
| FR-09 | UC-10 | `userService.ts`, `userRoutes.ts` | `fineUserService.test.ts`, `api.test.ts`, `extendedFeatures.test.ts` | Đạt |
| FR-10 | UC-09 | `reportService.ts`, `settingsService.ts`, `settingsRoutes.ts` | `bookReportService.test.ts`, `api.test.ts`, `extendedFeatures.test.ts` | Đạt |
| FR-11 | UC-04 | `loanService.ts`, `reservationService.ts`, `notificationService.ts`, `authService.ts` | `authSecurity.test.ts`, `loanService.test.ts`, `extendedFeatures.test.ts` | Đạt |

---

## 1.6. Kế hoạch Tiến hóa, Quản lý Phiên bản & Ứng dụng AI (Chương 8–9)
- **Quản lý phiên bản:** Áp dụng Semantic Versioning `MAJOR.MINOR.PATCH`: `v1.0.0` → `v1.1.0` → `v1.2.0` → **`v1.3.0`** (chi tiết tại [CHANGELOG.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/CHANGELOG.md)).
- **Ứng dụng công cụ AI có trách nhiệm (5 nguyên tắc):**
  1. Con người xác định đặc tả, oracle kiểm thử và chịu trách nhiệm cuối cùng với mọi dòng mã.
  2. Không đưa dữ liệu nhạy cảm hay bí mật hệ thống vào prompt; tách sạch mật khẩu khỏi UI & phản hồi API.
  3. Mọi mã/test/tài liệu sinh ra đều được kiểm chứng thực tế bằng `tsc --noEmit`, `vitest --coverage`, `vite build` và quét chuỗi bí mật trên bundle.
  4. Lưu nhật ký kiểm chứng thực tế (như rà soát ngày hạn trả rơi Chủ nhật `2026-12-13`, xử lý supertest `Buffer` cho endpoint `/api/books/:id/cover.svg`).
  5. Giữ kiến trúc 4 tầng Parnas gọn sạch, bổ sung bảng `system_settings` và SVG generator ở `domain/` mà không phá vỡ phân tầng.
