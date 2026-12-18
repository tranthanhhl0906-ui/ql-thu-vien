# Tài liệu Kế hoạch Kiểm thử (Master Test Plan) & Đặc tả 111 Ca Kiểm thử (`TC-001`..`TC-111`)

> **Dự án:** `QLThuVien` — Hệ thống Quản lý Thư viện Web (Bài tập lớn Công nghệ phần mềm CSE1531 / SE302)  
> **Phiên bản tài liệu:** `v1.3.0` · **Chuẩn tham chiếu:** IEEE 829 / ISTQB Foundation · **Ngày cập nhật:** `2026-12-18`

---

## Phần I: Kế hoạch Kiểm thử Tổng thể (Master Test Plan)

### 1. Giới thiệu & Định danh Tài liệu
- **Tên hệ thống:** Hệ thống Quản lý Thư viện Web (`QLThuVien`) gồm Frontend React 18 + Vite 6 (8 màn hình + OPAC Khách) và Backend REST API Node.js + Express + TypeScript + SQLite (`node:sqlite`, **9 bảng chuẩn 3NF**).
- **Mục đích tài liệu:** Quy hoạch phạm vi, chiến lược kiểm thử, môi trường, dữ liệu mẫu **320 người dùng / 10 thể loại / 130 đầu sách (100% ảnh bìa) / 350 bản sao**, tiêu chí nghiệm thu, ma trận truy xuất và đặc tả chi tiết **111 ca kiểm thử (`TC-001`..`TC-111`)** ánh xạ 1-1 với **111 test tự động Vitest** đang chạy thật trong mã nguồn.

### 2. Mục tiêu Chất lượng (Quality Objectives)
1. **Đúng đắn nghiệp vụ 100%:** Toàn bộ quy tắc mượn tối đa 5 cuốn, gia hạn tối đa 2 lần (+7 ngày), giữ chỗ đặt trước FIFO 3 ngày, mượn online 4 bước, miễn phạt Chủ nhật / ngày lễ VN, phạt lũy tiến trần `200.000đ` và đền bù `% giá bìa` phải chính xác ở mọi giá trị biên.
2. **Bảo mật & RBAC chặt chẽ:** Xác thực JWT + kiểm tra trạng thái `ACTIVE` trực tiếp từ CSDL; bảo vệ toàn vẹn **4 tác nhân** (Khách, `READER`, `LIBRARIAN`, `ADMIN` — 32 quyền RBAC), chống lộ mật khẩu/`password_hash` trên HTML/JS/JSON và cấm tuyệt đối `SELECT * FROM users`.
3. **Toàn vẹn dữ liệu & Kiến trúc Parnas:** Giao dịch đa bảng bọc trong `SqliteUnitOfWork`; tầng `src/server/domain/` và `src/server/services/` hoàn toàn độc lập SQLite.
4. **Hiệu năng & Độ bao phủ:** Tổng tỷ lệ bao phủ Server đạt tối thiểu `85%` Statements, `95%` Functions; toàn bộ 111 test tự động hoàn tất trong `< 15 giây` ngay trên bộ dữ liệu 320 người dùng & 130 đầu sách.

### 3. Phạm vi Kiểm thử (Scope)
| Hạng mục | Thuộc phạm vi (In-Scope) | Ngoài phạm vi (Out-of-Scope) |
|---|---|---|
| **Domain & Policy** | `fineCalculator`, `loanPolicy`, `codeFormat`, `dateUtils`, `errors`, `permissions`, `bookCoverSvg` | Thư viện mã nguồn mở bên thứ 3 (`express`, `bcryptjs`, `jsonwebtoken`) |
| **Services (Mock Repo)** | `AuthService`, `BookService`, `LoanService`, `ReservationService`, `FineService`, `UserService`, `ReportService`, `SettingsService`, `NotificationService` | Gửi email/SMS thật ra ngoài mạng Internet |
| **Repository & Transaction** | `SqliteUnitOfWork` (commit, nested transaction, rollback), không lộ `password_hash`, seed **320 tài khoản & 130 đầu sách** | Đánh tải DDoS phân tán trên nhiều node |
| **REST API & Validation** | `/api/health`, `/api/auth/*`, `/api/books/*` (kể cả `public-highlights` & `/:id/cover.svg`), `/api/loans/*`, `/api/reservations/*`, `/api/fines/*`, `/api/users/*`, `/api/reports/*`, `/api/settings/*`, `/api/notifications` (Zod + RBAC) | Kiểm thử tương thích trình duyệt IE cũ |
| **Anti-Exposure Static Scan** | Quét mã nguồn `src/client/` và bundle `dist/client/` đảm bảo 0 mật khẩu hardcode | Pentest hạ tầng mạng / DNS bên ngoài |

### 4. Chiến lược & Phương pháp Thiết kế Test
Hệ thống áp dụng **Tháp kiểm thử 3 tầng** bằng **Vitest `2.1.9` + `@vitest/coverage-v8` + `Supertest`**:
1. **Tầng 1 — Domain & Architecture Unit Tests (39 TC: `TC-001`..`TC-039`, 5 file):**
   - *Phân lớp tương đương & Giá trị biên (BVA):* Áp dụng cho tính phạt (`0, 1, 7, 8, 14, 15, 20, 21, 60` ngày), hạn mức mượn (`4` vs `5`), số lần gia hạn (`1` vs `2`), định dạng mã và tịnh tiến ngày lễ/Chủ nhật.
   - *Bảng quyết định (Decision Table):* Áp dụng cho ma trận phân quyền 3 vai trò × `PERMISSION_CATALOG` (32 quyền).
   - *Kiểm tra kiến trúc tĩnh (Fitness Test):* Quét toàn bộ `domain/` và `services/` cấm import `sqlite`.
2. **Tầng 2 — Service Unit Tests với Mock Repository (42 TC: `TC-040`..`TC-081`, 5 file):**
   - Cô lập từng service bằng `vi.fn()` cho các repository interface và mock `IUnitOfWork`, kiểm chứng đầy đủ luồng thành công và mọi nhánh lỗi `400 / 401 / 403 / 404 / 409`.
   - Quét tĩnh chống lộ thông tin đăng nhập trong `src/client/` và cấm `SELECT * FROM users` trong `src/server/`.
3. **Tầng 3 — Transaction & REST API Integration Tests (30 TC: `TC-082`..`TC-111`, 3 file):**
   - Kiểm thử trên SQLite `:memory:` với `seedDatabase(db)` (**320 người dùng**, **130 đầu sách**, **350 bản sao**) qua `supertest`.
   - Kiểm chứng end-to-end đăng ký → đăng nhập username → OPAC Khách → mượn online 4 bước → quét mã nhanh → gia hạn → trả sách tính phạt/% giá bìa → thu/miễn phạt → đặt trước FIFO → hết hạn giữ chỗ (`EXPIRED`) → cấu hình `system_settings` + sao lưu JSON + CSV → ảnh bìa 130/130 & SVG endpoint.

### 5. Môi trường & Bộ dữ liệu Kiểm thử
- **Nền tảng thực thi:** Windows / Linux CI (`ubuntu-latest`), Node.js `v24+`, TypeScript `tsc --noEmit`, Vitest `2.1.9` + v8 Coverage, SQLite `node:sqlite` (`:memory:` cho test tích hợp và `database/qlthuvien.db` cho runtime).
- **Bộ dữ liệu chuẩn hóa (`seed.ts`):**
  - **Tổng người dùng: `320` tài khoản** (`ACTIVE = 307`, `LOCKED = 13`), định danh `username`, `member_code`, `email` duy nhất 100%, mật khẩu băm `bcrypt` cost `10`:
    - **Quản trị viên (`ADMIN` — `5` tài khoản):** `admin`, `admin02` (`AD001..AD002`) + 3 bổ sung `admin03..admin05` (`AD003..AD005`).
    - **Thủ thư (`LIBRARIAN` — `15` tài khoản):** `thuthu..thuthu03` (`TT001..TT003`) + 12 bổ sung `thuthu04..thuthu15` (`TT004..TT015`).
    - **Bạn đọc (`READER` — `300` tài khoản):** `sv01..sv15` (`A45101..A45115`, `sv15` `LOCKED`) + 285 bổ sung `sv016..sv300` (`A45116..A45400`, trong đó 12 tài khoản chia hết cho `25` ở trạng thái `LOCKED`). Mã `BD-NNNN` được giữ riêng cho luồng tự đăng ký `POST /api/auth/register`.
  - **Kho tài liệu:** `10` thể loại, **`130` đầu sách (`100%` có `cover_url`: OpenLibrary + `/api/books/:id/cover.svg`)**, **`350` bản sao (`TLU-BK-001`..`TLU-BK-350`)**.
  - **Giao dịch & Cấu hình mẫu:** `14` phiếu mượn (`PM-2026-0001..0014`), `4` phí phạt đủ 3 trạng thái (`PAID`, `UNPAID`, `WAIVED`), `4` phiếu đặt trước (`PENDING`, `FULFILLED`, `CANCELLED`), `10` `audit_logs`, `10` cấu hình `system_settings`.

### 6. Tiêu chí Kiểm thử (Entry / Suspension / Exit Criteria)
- **Entry Criteria:** Biên dịch TypeScript không lỗi (`npm run typecheck` exit `0`), lược đồ `database/schema.sql` và dữ liệu `seed.ts` đồng bộ, không có lỗi cú pháp ở `src/` và `tests/`.
- **Suspension Criteria:** Dừng nghiệm thu nếu có hơn 1 lỗi nghiêm trọng làm gãy toàn bộ kết nối SQLite `:memory:` hoặc vi phạm lộ thông tin mật khẩu/`password_hash`.
- **Exit Criteria (Nghiệm thu):**
  - `13/13` file test và **`111/111` test cases PASS (`0` failed, `0` skipped)**.
  - `npm run typecheck` và `npm run build` đều đạt exit code `0`.
  - Độ bao phủ Server vượt ngưỡng: Statements $\ge 85\%$, Functions $\ge 95\%$.
  - Quét `dist/client/` trả về `0` chuỗi mật khẩu mẫu / `password_hash`.

### 7. Rủi ro & Biện pháp Giảm thiểu
| Rủi ro | Mức độ | Biện pháp giảm thiểu |
|---|---|---|
| Seed 320 tài khoản lặp lại bcrypt làm chậm 28 test tích hợp | Trung bình | Cache lazy 3 bcrypt hash ở module-level trong `seed.ts` + bọc `BEGIN IMMEDIATE ... COMMIT`, giúp toàn bộ suite chạy xong trong ~11 giây. |
| Sinh viên mở rộng `sv016..sv300` trùng mã thẻ `BD-` của đăng ký mới | Cao | Quy định nhóm seed dùng `A45116..A45400`, tách riêng khỏi tiền tố `BD-NNNN` của `formatReaderCode`. |
| Mất mạng khi demo khiến ảnh bìa sách ngoài bị vỡ | Cao | Endpoint nội bộ `GET /api/books/:id/cover.svg` ở `domain/bookCoverSvg.ts` + thẻ `<img>` fallback tự động qua `onError`. |
| Mất dữ liệu hoặc lệch ngày mẫu khi bảo vệ khác ngày | Cao | Ngày hạn mượn và quá hạn tính động từ `getTodayIso()` và lệnh `npm run seed:reset`. |

### 8. Vai trò & Quy trình TDD / CI
- **Phát triển theo TDD:** Nhóm `FineCalculator` được phát triển nghiêm ngặt theo chu trình Red (`8cf9ed4`) → Green (`b12c001`) → Refactor (`a6ad0e5`).
- **CI tự động (`.github/workflows/ci.yml`):** Tự động chạy `npm ci` → `npm run typecheck` → `npm run test:coverage` → `npm run build` trên mỗi `push` và `pull_request` vào `main`.

### 9. Ma trận Truy xuất Use Case ↔ Nhóm Test Case
| Use Case / Thành phần | Tên chức năng | Nhóm Test Case | File Test Thực thi | Số lượng TC |
|---|---|---|---|---:|
| **UC-12** | Tính phí phạt quá hạn & ngày lễ | `TC-001`..`TC-014` | `tests/unit/fineCalculator.test.ts` | 14 |
| **UC-02, UC-03, UC-05, UC-11** | Điều kiện mượn, gia hạn, đặt trước | `TC-015`..`TC-028` | `tests/unit/loanPolicy.test.ts` | 14 |
| **Domain Utils** | Sinh mã tuần tự, ngày hiện tại, `AppError` | `TC-029`..`TC-033` | `tests/unit/codeFormat.test.ts` | 5 |
| **Kiến trúc & UC-10 (RBAC)** | Tách tầng Parnas & Ma trận Phân quyền | `TC-034`..`TC-039` | `architecture.test.ts`, `permissions.test.ts` | 6 |
| **UC-00 & Anti-Exposure** | Đăng nhập, Đăng ký & Quét lộ mật khẩu | `TC-040`..`TC-049` | `tests/unit/authSecurity.test.ts` | 10 |
| **UC-01, UC-08, UC-09** | Quản lý sách, bản sao, danh mục & KPIs | `TC-050`..`TC-059` | `tests/unit/bookReportService.test.ts` | 10 |
| **UC-03, UC-05, UC-06** | Dịch vụ Mượn, Gia hạn, Trả & Mất sách | `TC-060`..`TC-067` | `tests/unit/loanService.test.ts` | 8 |
| **UC-02** | Hàng đợi Đặt trước FIFO, Hủy & Hết hạn | `TC-068`..`TC-074` | `tests/unit/reservationService.test.ts` | 7 |
| **UC-07, UC-10** | Thu/miễn phạt & Quản trị Tài khoản | `TC-075`..`TC-081` | `tests/unit/fineUserService.test.ts` | 7 |
| **Cốt lõi & 320 Users** | Giao dịch Atomicity, REST API, RBAC, Zod | `TC-082`..`TC-100` | `unitOfWork.test.ts`, `api.test.ts` | 19 |
| **Mở rộng & 130 Sách có Bìa** | OPAC Khách, Mượn Online, Thẻ, Giá bìa/Thanh lý, Cấu hình/Backup/CSV, Quét nhanh, Thông báo, SVG Bìa | `TC-101`..`TC-111` | `tests/integration/extendedFeatures.test.ts` | 11 |
| **Tổng cộng** | **11 nhóm chức năng / 13 file test** | **`TC-001`..`TC-111`** | **Vitest + Supertest + SQLite** | **111** |

### 10. Tổng hợp Kết quả Thực thi & Độ bao phủ (v8 Coverage)
Kết quả chạy thực tế lệnh `npm run test:coverage` sau lần cập nhật cuối:
- **Test Files:** `13 passed (13)` · **Tests:** `111 passed (111)` (`0 failed`, `0 skipped`)
- **Coverage (`All files`):** **89.85%** Statements · **76.70%** Branch · **98.27%** Functions · **89.85%** Lines
  - `src/server/domain/`: **97.37%** Stmts · **86.23%** Branch · **100%** Funcs
  - `src/server/services/`: **90.14%** Stmts · **75.18%** Branch · **100%** Funcs
  - `src/server/repositories/sqlite/`: **97.78%** Stmts · **81.17%** Branch · **98.75%** Funcs
  - `src/server/routes/`: **89.85%** Stmts · **67.64%** Branch · **100%** Funcs

---

## Phần II: Đặc tả Chi tiết 111 Ca Kiểm thử (`TC-001` – `TC-111`)

### Nhóm 1: Tính Phí Phạt Quá Hạn (`fineCalculator.test.ts` — `TC-001`..`TC-014`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-001** | UC-12 / FineCalculator | Trả sách trước hạn vào ngày làm việc | `dueDate='2026-06-10'`, `returnDate='2026-06-08'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=0`, `amount=0`, `reason='Trả đúng hạn'` | Cao | Pass |
| **TC-002** | UC-12 / FineCalculator | Biên trả đúng ngày hạn trả | `dueDate='2026-06-10'`, `returnDate='2026-06-10'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=0`, `amount=0` | Cao | Pass |
| **TC-003** | UC-12 / FineCalculator | Giá trị biên dưới bậc 1 (trễ 1 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-06-11'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=1`, `amount=5000` | Cao | Pass |
| **TC-004** | UC-12 / FineCalculator | Giá trị biên trên bậc 1 (trễ 7 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-06-17'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=7`, `amount=35000` | Cao | Pass |
| **TC-005** | UC-12 / FineCalculator | Giá trị biên dưới bậc 2 (trễ 8 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-06-18'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=8`, `amount=45000` (`35k + 10k`) | Cao | Pass |
| **TC-006** | UC-12 / FineCalculator | Giá trị biên trên bậc 2 (trễ 14 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-06-24'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=14`, `amount=105000` (`35k + 70k`) | Cao | Pass |
| **TC-007** | UC-12 / FineCalculator | Giá trị biên dưới bậc 3 (trễ 15 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-06-25'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=15`, `amount=120000` (`105k + 15k`) | Cao | Pass |
| **TC-008** | UC-12 / FineCalculator | Giá trị biên trên bậc 3 (trễ 20 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-06-30'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=20`, `amount=195000` (`105k + 90k`) | Cao | Pass |
| **TC-009** | UC-12 / FineCalculator | Giá trị biên chạm trần phạt (trễ 21 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-07-01'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=21`, bị chặn trần `amount=200000` | Cao | Pass |
| **TC-010** | UC-12 / FineCalculator | Vượt trần phạt dài ngày (trễ 60 ngày) | `dueDate='2026-06-10'`, `returnDate='2026-08-09'` | Gọi `calculateLateFine(dueDate, returnDate)` | `daysLate=60`, vẫn giữ tối đa `amount=200000` | Trung bình | Pass |
| **TC-011** | UC-12 / FineCalculator | Tịnh tiến hạn trả rơi vào ngày lễ VN `02/09` | `dueDate='2026-09-02'`, `returnDate='2026-09-03'` | Gọi `calculateLateFine` kiểm tra danh sách lễ mặc định | Tịnh tiến sang `2026-09-03`, `daysLate=0`, `amount=0` | Cao | Pass |
| **TC-012** | UC-12 / FineCalculator | Tịnh tiến hạn trả rơi vào Chủ nhật | `dueDate='2026-06-14'` (CN), `returnDate='2026-06-15'` | Gọi `calculateLateFine(dueDate, returnDate)` | Tịnh tiến sang Thứ Hai `2026-06-15`, `daysLate=0`, `amount=0` | Cao | Pass |
| **TC-013** | UC-12 / FineCalculator | Lễ tùy chỉnh nối tiếp Chủ nhật (cộng dồn ân hạn) | `dueDate='2026-06-14'` (CN), `returnDate='2026-06-16'`, `holidays=['2026-06-15']` | Gọi `calculateLateFine` kèm danh sách ngày lễ tùy chỉnh | Tịnh tiến qua CN + lễ sang `2026-06-16`, `daysLate=0`, `amount=0` | Trung bình | Pass |
| **TC-014** | UC-12 / FineCalculator | Đầu vào chuỗi ngày sai định dạng hoặc ngày ảo | `dueDate='invalid-date'` / `'2026-02-30'`, `returnDate='2026-06-15'` | Gọi `calculateLateFine` với chuỗi ngày không hợp lệ | Ném ngoại lệ `Error` | Cao | Pass |

### Nhóm 2: Chính sách Mượn, Gia hạn & Đặt trước (`loanPolicy.test.ts` — `TC-015`..`TC-028`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-015** | UC-11 / LoanPolicy | Cho phép mượn khi mọi điều kiện hợp lệ | `ACTIVE`, `availableCopies`, `unpaidFines=0`, `activeLoans=2`, `overdueLoans=0`, `copy='AVAILABLE'` | Gọi `canBorrowBook(input)` | `{ allowed: true }` | Cao | Pass |
| **TC-016** | UC-11 / LoanPolicy | Cho phép mượn bản sao `RESERVED` giữ cho chính bạn đọc | `copy='RESERVED'`, `copyHeldForThisReader=true`, các điều kiện khác đạt | Gọi `canBorrowBook(input)` | `{ allowed: true }` | Cao | Pass |
| **TC-017** | UC-11 / LoanPolicy | Từ chối mượn khi tài khoản bị khóa (`LOCKED`) | `readerStatus='LOCKED'`, các điều kiện khác đạt | Gọi `canBorrowBook(input)` | `{ allowed: false, reason }` | Cao | Pass |
| **TC-018** | UC-11 / LoanPolicy | Từ chối mượn khi còn phí phạt chưa thanh toán | `unpaidFinesCount=1`, các điều kiện khác đạt | Gọi `canBorrowBook(input)` | `{ allowed: false, reason }` | Cao | Pass |
| **TC-019** | UC-11 / LoanPolicy | Từ chối mượn khi có sách quá hạn chưa trả | `overdueLoansCount=1`, các điều kiện khác đạt | Gọi `canBorrowBook(input)` | `{ allowed: false, reason }` | Cao | Pass |
| **TC-020** | UC-11 / LoanPolicy | Kiểm tra giá trị biên hạn mức mượn 4 vs 5 cuốn | TH1 `activeLoansCount=4`; TH2 `activeLoansCount=5` | Gọi `canBorrowBook` cho cả 2 giá trị biên | `4` → `allowed: true`; `5` → `allowed: false` | Cao | Pass |
| **TC-021** | UC-11 / LoanPolicy | Từ chối khi bản sao `RESERVED` cho người khác hoặc `BORROWED` | TH1 `copy='RESERVED', copyHeldForThisReader=false`; TH2 `copy='BORROWED'` | Gọi `canBorrowBook` cho cả 2 trạng thái | Cả 2 trường hợp đều trả `allowed: false` | Cao | Pass |
| **TC-022** | UC-03 / LoanPolicy | Cho phép gia hạn đúng hạn khi `renewCount=1` | `status='ACTIVE'`, `renewCount=1`, `today=dueDate`, `hasActiveResv=false` | Gọi `canRenewLoan(input)` | `{ allowed: true }` | Cao | Pass |
| **TC-023** | UC-03 / LoanPolicy | Chặn gia hạn ở biên tối đa `renewCount=2` | `status='ACTIVE'`, `renewCount=2`, chưa quá hạn | Gọi `canRenewLoan(input)` | `{ allowed: false }` | Cao | Pass |
| **TC-024** | UC-03 / LoanPolicy | Chặn gia hạn khi đã quá hạn 1 ngày | `dueDate='2026-06-14'`, `today='2026-06-15'`, `renewCount=0` | Gọi `canRenewLoan(input)` | `{ allowed: false }` | Cao | Pass |
| **TC-025** | UC-03 / LoanPolicy | Chặn gia hạn khi đầu sách đang có bạn đọc khác đặt trước | `hasActiveReservationsForBook=true`, `renewCount=0` | Gọi `canRenewLoan(input)` | `{ allowed: false }` | Cao | Pass |
| **TC-026** | UC-03 / LoanPolicy | Chặn gia hạn phiếu đã hoàn tất trả (`RETURNED`) | `loanStatus='RETURNED'`, `renewCount=0` | Gọi `canRenewLoan(input)` | `{ allowed: false }` | Trung bình | Pass |
| **TC-027** | UC-02 / LoanPolicy | Điều kiện đặt trước: hết bản sẵn sàng & dưới 3 lượt | Kiểm tra lần lượt: còn sách (`avail=1`), đang mượn sách đó, đã đặt, đạt 3 lượt, và hợp lệ (`avail=0, activeRes=2`) | Gọi `canPlaceReservation(input)` cho 5 tình huống | Chỉ tình huống `avail=0`, chưa mượn, chưa đặt, `< 3` lượt mới `allowed: true` | Cao | Pass |
| **TC-028** | UC-03 / UC-05 | Tính ngày hạn trả mới (+14 ngày) và gia hạn (+7 ngày) | `baseDate='2026-06-01'` | Gọi `computeInitialDueDate(baseDate)` & `computeRenewedDueDate('2026-06-15')` | Trả `'2026-06-15'` và `'2026-06-22'` | Trung bình | Pass |

### Nhóm 3: Tiện ích Domain — Sinh mã, Ngày & Ngoại lệ (`codeFormat.test.ts` — `TC-029`..`TC-033`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-029** | Domain / CodeFormat | Sinh mã phiếu mượn tuần tự `PM-YYYY-NNNN` | Năm `'2026'`, thứ tự `1, 6, 1234` | Gọi `formatLoanCode('2026', n)` | `'PM-2026-0001'`, `'PM-2026-0006'`, `'PM-2026-1234'` | Cao | Pass |
| **TC-030** | Domain / CodeFormat | Sinh mã vạch bản sao tuần tự `TLU-BK-NNN` | Thứ tự `1, 25, 105` | Gọi `formatBarcode(n)` | `'TLU-BK-001'`, `'TLU-BK-025'`, `'TLU-BK-105'` | Cao | Pass |
| **TC-031** | Domain / CodeFormat | Sinh mã thẻ bạn đọc tự đăng ký `BD-NNNN` | Thứ tự `1, 42, 1000` | Gọi `formatReaderCode(n)` | `'BD-0001'`, `'BD-0042'`, `'BD-1000'` | Cao | Pass |
| **TC-032** | Domain / DateUtils | Lấy ngày hiện tại chuẩn ISO `YYYY-MM-DD` | Đóng băng thời gian hệ thống tại `2026-04-09T08:30:00` | Gọi `vi.setSystemTime(...)` rồi `getTodayIso()` | Trả về đúng `'2026-04-09'`, khôi phục real timers | Trung bình | Pass |
| **TC-033** | Domain / Errors | Khởi tạo `AppError` với mã lỗi mặc định và tùy chỉnh | TH1 `new AppError('msg')`; TH2 `new AppError('Trùng mã thẻ', 409)` | Kiểm tra `instanceof Error`, `.name`, `.statusCode`, `.message` | TH1 `statusCode=400`; TH2 `statusCode=409`, `name='AppError'` | Trung bình | Pass |

### Nhóm 4: Kiến trúc Parnas & Ma trận Phân quyền RBAC (`architecture.test.ts`, `permissions.test.ts` — `TC-034`..`TC-039`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-034** | Kiến trúc Parnas | Domain & Services không phụ thuộc SQLite | Toàn bộ file `.ts` trong `src/server/domain/` và `src/server/services/` | Quét đệ quy kiểm tra `node:sqlite`, `sqlite3`, `better-sqlite3` | Không file nào vi phạm import SQLite | Cao | Pass |
| **TC-035** | UC-10 / RBAC | Bạn đọc (`READER`) chỉ có quyền tra cứu & lưu thông cá nhân | Role `'READER'` | Kiểm tra `getPermissionsForRole('READER')` và `hasPermission` | Có `BOOK_READ`, `LOAN_RENEW_OWN`, `RESERVATION_CREATE`; bị từ chối quyền Staff/Admin | Cao | Pass |
| **TC-036** | UC-10 / RBAC | Thủ thư (`LIBRARIAN`) có quyền nghiệp vụ kho & lưu thông, không có quyền Admin | Role `'LIBRARIAN'` | Kiểm tra `hasPermission('LIBRARIAN', ...)` với 13 quyền trọng yếu | Được thêm/sửa sách, thể loại, mượn trả, thu phạt; bị chặn `BOOK_DELETE`, `USER_*` | Cao | Pass |
| **TC-037** | UC-10 / RBAC | Quản trị viên (`ADMIN`) kế thừa toàn bộ quyền Thủ thư & giữ độc quyền | Ma trận `getRolePermissionMatrix()` | So sánh `matrix.ADMIN` với `matrix.LIBRARIAN` và `PERMISSION_CATALOG` | `ADMIN` chứa 100% quyền `LIBRARIAN` + toàn bộ `PERMISSION_CATALOG` | Cao | Pass |
| **TC-038** | UC-10 / RBAC | Danh mục `PERMISSION_CATALOG` không trùng mã quyền & đủ nhãn mô tả | Mảng `PERMISSION_CATALOG` | Kiểm tra kích thước `Set(codes)` và độ dài `label`, `group`, `description` | `new Set(codes).size === codes.length`; mọi trường mô tả đầy đủ | Trung bình | Pass |
| **TC-039** | UC-10 / RBAC | `getPermissionsForRole` trả về bản sao độc lập (chống mutate) | Gọi `perms = getPermissionsForRole('READER')`, cố tình `push` thêm phần tử | Kiểm tra lại `getPermissionsForRole('READER')` lần 2 | Độ dài và nội dung ma trận gốc không bị thay đổi | Trung bình | Pass |

### Nhóm 5: Bảo mật Đăng nhập, Đăng ký & Anti-Exposure (`authSecurity.test.ts` — `TC-040`..`TC-049`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-040** | Bảo mật / Anti-Exposure | `src/client/` không chứa tài khoản/mật khẩu hardcode hay `password_hash` | Toàn bộ `.ts/.tsx/.html` trong `src/client/` | Quét nội dung khớp regex `Admin@123\|ThuThu@123\|SinhVien@123\|password_hash` | 0 file khớp pattern nhạy cảm | Cao | Pass |
| **TC-041** | Bảo mật / SQL | `src/server/` không sử dụng `SELECT * FROM users` | Toàn bộ `.ts` trong `src/server/` | Quét nội dung khớp `/SELECT\s+\*\s+FROM\s+users/i` | 0 file dùng `SELECT * FROM users` | Cao | Pass |
| **TC-042** | UC-00 / AuthService | Đăng ký kiểm tra format username, xác nhận mật khẩu, băm bcrypt & login username | Input lỗi format, sai `confirm_password`, rồi input hợp lệ `'NguyenVanA'` | Gọi `svc.register(...)`, kiểm tra bcrypt hash, rồi gọi `svc.login('nguyenvana', ...)` | Ném 400 với input lỗi; lưu hash `$2...`; login trả `user` sạch không chứa `password_hash` | Cao | Pass |
| **TC-043** | UC-00 / AuthService | Đăng ký từ chối họ tên `< 2` ký tự và mật khẩu `< 6` ký tự | `full_name='A'` và `password='123'` | Gọi `svc.register(...)` | Ném `AppError(400)` tương ứng cho từng lỗi | Cao | Pass |
| **TC-044** | UC-00 / AuthService | Đăng ký trả `409` khi trùng `username` hoặc `email` | Mock `findByUsername` / `findByEmail` trả về bản ghi đã tồn tại | Gọi `svc.register(...)` | Ném `AppError(409)` với thông báo trùng lặp rõ ràng | Cao | Pass |
| **TC-045** | UC-00 / AuthService | Đăng ký chạy trong `UnitOfWork` & sinh mã nối tiếp `BD-0002` | Mock `getMaxReaderSequence()` trả `1`, có `uow.runInTransaction` | Gọi `svc.register(...)` | `runInTransaction` gọi 1 lần; tạo user `member_code='BD-0002'`, `role='READER'` | Cao | Pass |
| **TC-046** | UC-00 / AuthService | Đăng nhập trả `400` khi thiếu tên đăng nhập hoặc mật khẩu | `login('   ', 'Password@123')` và `login('sv01', '')` | Gọi `svc.login(...)` | Ném `AppError(400)` yêu cầu nhập đầy đủ thông tin | Cao | Pass |
| **TC-047** | UC-00 / AuthService | Đăng nhập trả `401` khi sai tài khoản hoặc sai mật khẩu | Mock `findAuthByIdentifier` không có hoặc hash bcrypt không khớp | Gọi `svc.login('unknown', ...)` và `svc.login('sv01', 'WrongPass@999')` | Đều ném `AppError(401)` `"không chính xác"` (không phân biệt lộ user tồn tại) | Cao | Pass |
| **TC-048** | UC-00 / AuthService | Đăng nhập trả `403` khi tài khoản bị khóa (`LOCKED`) | User `sv15` có `status='LOCKED'`, mật khẩu đúng | Gọi `svc.login('sv15', 'CorrectPass@1')` | Ném `AppError` có `statusCode=403` | Cao | Pass |
| **TC-049** | UC-00 / AuthService | `getProfile` trả `SafeUserDto` sạch và ném `404` khi không tồn tại | Mock `findById` trả về user hợp lệ rồi `undefined` | Gọi `svc.getProfile(5)` và `svc.getProfile(999)` | Hợp lệ không có `password_hash`; id `999` ném `404` | Trung bình | Pass |

### Nhóm 6: Quản lý Sách, Bản sao, Thể loại & Báo cáo (`bookReportService.test.ts` — `TC-050`..`TC-059`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-050** | UC-08 / BookService | Tạo thể loại mới chuẩn hóa chữ hoa & chặn trùng mã (`409`) | `code='  khtn '`, `name='Khoa học tự nhiên'` | Gọi `createCategory(2, ...)` rồi gọi lặp khi đã tồn tại | Chuẩn hóa thành `'KHTN'`, ghi audit `CREATE_CATEGORY`; trùng mã ném `409` | Trung bình | Pass |
| **TC-051** | UC-01 / BookService | Lấy chi tiết đầu sách kèm danh sách bản sao & lỗi `404` | Sách `id=1` có 1 bản sao; `id=999` không tồn tại | Gọi `getBookDetail(1)` và `getBookDetail(999)` | Trả `{ book, copies }` cho `id=1`; ném `404` cho `999` | Cao | Pass |
| **TC-052** | UC-08 / BookService | Tạo đầu sách mới sinh barcode tuần tự trong transaction & chặn trùng ISBN | `getMaxBarcodeSequence()=9`, `initial_copies=2`, `isbn='978-6040000001'` | Gọi `createBook(...)`, sau đó gọi lặp với ISBN trùng | Sinh `TLU-BK-010`, `TLU-BK-011`, ghi audit `CREATE_BOOK`; trùng ISBN ném `409` | Cao | Pass |
| **TC-053** | UC-08 / BookService | Giới hạn số lượng bản sao khởi tạo trong `[0..20]` | Lần 1 `initial_copies=-5`; lần 2 `initial_copies=50` | Gọi `createBook(...)` 2 lần | Lần 1 tạo `0` bản sao; lần 2 kẹp tối đa `20` bản sao | Trung bình | Pass |
| **TC-054** | UC-08 / BookService | Cập nhật thông tin đầu sách & ném `404` nếu sách không tồn tại | `id=1` hợp lệ, `id=999` trả `undefined` | Gọi `updateBook(2, 1, { shelf_location: 'Kệ Z9' })` và `updateBook(2, 999, ...)` | Cập nhật thành công + audit `UPDATE_BOOK`; `999` ném `404` | Trung bình | Pass |
| **TC-055** | UC-08 / BookService | Thêm bản sao tự sinh mã vạch và chặn trùng mã vạch / sách `404` | Book `id=5` hợp lệ, `id=999` thiếu | Gọi `addCopy` cho `999`, cho `5` tự động, và mã trùng `TLU-BK-010` | `999` ném `404`; tự sinh `'TLU-BK-010'`; trùng mã ném `409` | Cao | Pass |
| **TC-056** | UC-08 / BookService | Cập nhật tình trạng bản sao & chặn đổi khi đang `BORROWED`/`RESERVED` | Copy `999` thiếu; copy `10` đang `BORROWED`; copy `11` đang `AVAILABLE` | Gọi `updateCopy` lần lượt cho 3 bản sao | Copy `999` → `404`; copy `10` → `409`; copy `11` → `DAMAGED`/`LOST` | Cao | Pass |
| **TC-057** | UC-08 / BookService | Xóa đầu sách chặn non-ADMIN (`403`), sách `404` và sách có giao dịch (`409`) | Thử với `LIBRARIAN`, `READER`, sách thiếu, và sách có `hasLoansOrActiveReservations=true` | Gọi `deleteBook(...)` qua từng tình huống | Trả đúng `403`, `404`, `409` tương ứng | Cao | Pass |
| **TC-058** | UC-08 / BookService | ADMIN xóa đầu sách chưa có giao dịch thành công & ghi audit `DELETE_BOOK` | `actorRole='ADMIN'`, sách `id=88` chưa có mượn/đặt | Gọi `deleteBook(1, 'ADMIN', 88)` | Gọi `deleteBook(88)` & ghi log `DELETE_BOOK` | Cao | Pass |
| **TC-059** | UC-09 / ReportService | Tổng hợp Dashboard KPIs, quá hạn, đặt trước và phí phạt | 2 sách (6 bản sao), 2 phiếu `ACTIVE` (1 quá hạn), 3 đặt trước, 3 phí phạt | Gọi `reportSvc.getSummary('2026-12-18')` | Tính đúng toàn bộ 8 KPI (`totalCopies=6`, `overdueLoansCount=1`, `pendingReservationsCount=2`, `unpaidFinesTotal=45000`, `paidFinesTotal=15000`) | Cao | Pass |

### Nhóm 7: Dịch vụ Lưu thông — Mượn, Gia hạn & Trả sách (`loanService.test.ts` — `TC-060`..`TC-067`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-060** | UC-05 / LoanService | Lập phiếu mượn thành công (+14 ngày) & đổi bản sao sang `BORROWED` | Bạn đọc `ACTIVE` đủ điều kiện, bản sao `AVAILABLE`, UoW giả lập | Gọi `issueLoan({ readerId, copyId, librarianId }, '2026-06-01')` | Tạo phiếu hạn `'2026-06-15'`, bản sao chuyển `'BORROWED'`, ghi audit | Cao | Pass |
| **TC-061** | UC-05, UC-11 | Chặn lập phiếu khi bạn đọc đang mượn đủ `5` cuốn | `countActiveByReader(3)` trả về `5` | Gọi `issueLoan(...)` | Ném `AppError` thông báo đạt giới hạn `5` cuốn | Cao | Pass |
| **TC-062** | UC-05, UC-11 | Chặn lập phiếu khi bạn đọc còn phí phạt chưa đóng | `countUnpaidByReader(3)` trả về `1` | Gọi `issueLoan(...)` | Ném `AppError` từ chối lập phiếu do còn nợ phạt | Cao | Pass |
| **TC-063** | UC-03 / LoanService | Chặn gia hạn khi đầu sách đang có người đặt trước | `hasActiveReservationForBook` trả về `true` | Gọi `renewLoan(1, 3, 'READER', '2026-06-10')` | Ném `AppError` chặn gia hạn | Cao | Pass |
| **TC-064** | UC-03 / LoanService | Chặn bạn đọc gia hạn hộ phiếu của bạn đọc khác (`403`) | Phiếu của `reader_id=3`, người gọi là `actorId=4` (`READER`) | Gọi `renewLoan(1, 4, 'READER', '2026-06-10')` | Ném `AppError(403)` cấm thao tác chéo | Cao | Pass |
| **TC-065** | UC-06 / LoanService | Trả sách trễ hạn khi có hàng đợi đặt trước | Trễ từ `2026-06-01` đến `2026-06-11`, có đặt trước `PENDING` của bạn đọc #4 | Gọi `returnLoan(1, 2, { condition: 'GOOD' }, '2026-06-11')` | Tạo phiếu phạt `UNPAID`, chuyển bản sao sang `RESERVED`, giữ chỗ đặt trước sang `READY` | Cao | Pass |
| **TC-066** | UC-05 / LoanService | Kiểm tra ngoại lệ `404` bạn đọc / sai vai trò / `404` bản sao khi mượn | Lần lượt mock `reader=undefined`, `reader.role='LIBRARIAN'`, `copy=undefined` | Gọi `issueLoan(...)` 3 lần | Ném `AppError(404)` hoặc `AppError(400)` tương ứng | Trung bình | Pass |
| **TC-067** | UC-06 / LoanService | Báo mất sách cộng `150.000đ` bồi thường & chuyển bản sao sang `LOST` | Trả phiếu đúng hạn nhưng cờ `lost: true` | Gọi `returnLoan(1, 2, { lost: true }, '2026-06-10')` | Tạo phí phạt `150000` VNĐ, đặt `copy.status='LOST'` | Cao | Pass |

### Nhóm 8: Dịch vụ Hàng đợi Đặt trước (`reservationService.test.ts` — `TC-068`..`TC-074`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-068** | UC-02 / Reservation | Phân tách quyền xem danh sách đặt trước (`READER` vs `LIBRARIAN`) | `READER` #3 và `LIBRARIAN` #2 | Gọi `listReservations(3, 'READER')` và `listReservations(2, 'LIBRARIAN')` | `READER` truyền filter `{ readerId: 3 }`; `LIBRARIAN` xem toàn bộ | Trung bình | Pass |
| **TC-069** | UC-02 / Reservation | Ném `404` khi đặt trước đầu sách không tồn tại | `bookRepo.findBookById` trả `undefined` | Gọi `createReservation(3, 999)` | Ném `AppError(404)` | Trung bình | Pass |
| **TC-070** | UC-02 / Reservation | Ném `400` khi sách còn sẵn / đã mượn / đã đặt / đủ `3` lượt | Kiểm thử 4 nhánh điều kiện từ chối đặt trước | Gọi `createReservation(3, 1)` qua 4 mock | Đều ném `AppError(400)` với lý do chính xác | Cao | Pass |
| **TC-071** | UC-02 / Reservation | Đặt trước thành công thiết lập hạn hiệu lực chờ `30` ngày | Sách hết bản sẵn sàng, `today='2026-06-01'` | Gọi `createReservation(3, 1, '2026-06-01')` | Tạo `PENDING` với `expires_at='2026-07-01'` | Cao | Pass |
| **TC-072** | UC-02 / Reservation | Hủy đặt trước kiểm tra `404`, `403` người khác và `400` đã `FULFILLED` | Mock thiếu bản ghi, sai `reader_id`, trạng thái `FULFILLED` | Gọi `cancelReservation` 3 lần | Ném đúng `404`, `403`, `400` | Trung bình | Pass |
| **TC-073** | UC-02 / Reservation | Hủy phiếu đang `READY` tự động nhường bản sao hoặc trả về `AVAILABLE` | TH1 còn người `PENDING` kế tiếp; TH2 hàng đợi rỗng | Gọi `cancelReservation` cho phiếu `READY` | TH1: chuyển bản sao giữ chỗ cho người kế tiếp (`READY`); TH2: trả bản sao về `AVAILABLE` | Cao | Pass |
| **TC-074** | UC-02 / Reservation | `expireStaleReservations` chuyển quá hạn `PENDING` & `READY` sang `EXPIRED` | Có 1 phiếu `PENDING` quá hạn và 1 phiếu `READY` giữ `held_copy_id` quá hạn | Gọi `expireStaleReservations('2026-06-20')` | Cả 2 sang `EXPIRED`; bản sao `READY` nhường tiếp hoặc giải phóng về `AVAILABLE` | Cao | Pass |

### Nhóm 9: Dịch vụ Phí Phạt & Quản trị Tài khoản (`fineUserService.test.ts` — `TC-075`..`TC-081`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-075** | UC-07 / FineService | Kiểm tra danh sách phạt theo vai trò, lỗi `404` / `400` và miễn phạt `WAIVED` | Fine #1 đã `PAID`, Fine #2 `UNPAID`, id #99 thiếu | Gọi `listFines` và `payOrWaiveFine` | Ném `404` nếu thiếu, `400` nếu đã xử lý; miễn phạt chuyển `'WAIVED'` & ghi audit | Cao | Pass |
| **TC-076** | UC-10 / UserService | Chặn `LIBRARIAN` tạo/khóa (`403`), trùng email (`409`), tự khóa (`400`), khóa Admin cuối | Thực thi qua các mock phân quyền & ràng buộc nghiệp vụ | Gọi `createUser` và `updateStatus` cho 6 nhánh lỗi | Chặn hoàn toàn vi phạm phân quyền và bảo vệ Admin cuối cùng | Cao | Pass |
| **TC-077** | UC-10 / UserService | `updateUser` phân quyền và chặn tự hạ vai trò Admin (`400`) | Admin #1 tự hạ mình; Admin #1 nâng `sv03` → `LIBRARIAN`; Thủ thư thử gọi | Gọi `updateUser` và `resetPassword` | Thủ thư → `403`; tự hạ → `400`; Admin nâng quyền & reset mật khẩu thành công | Cao | Pass |
| **TC-078** | UC-10 / UserService | `createUser` từ chối trùng `member_code` hoặc trùng `username` (`409`) | Mock `findByMemberCode` / `findByUsername` trả về tài khoản tồn tại | Gọi `createUser` với mã thẻ hoặc username trùng | Ném `AppError(409)` tương ứng | Cao | Pass |
| **TC-079** | UC-10 / UserService | `createUser` tự suy diễn `username` từ email prefix & fallback sang `member_code` | Không truyền `username`; TH1 `minh` trống; TH2 `minh` đã bị chiếm | Gọi `createUser` với `A45801` (`minh@tlu.vn`) và `A45802` (`minh@other.vn`) | User 1 lấy `'minh'`; User 2 fallback sang `'a45802'` | Trung bình | Pass |
| **TC-080** | UC-10 / UserService | `listUsers` lọc theo `role` và không trả trường `password_hash` | Mock `findAll` trả danh sách `ADMIN` | Gọi `svc.listUsers('ADMIN')` | Truyền `'ADMIN'` xuống repo; DTO trả về không có `'password_hash'` | Trung bình | Pass |
| **TC-081** | UC-10 / UserService | `resetPassword` chặn mật khẩu `< 6` ký tự (`400`), user `404` & ghi audit | `newPassword='12345'`, id `999` thiếu, rồi `id=12` với `'NewValid@123'` | Gọi `svc.resetPassword(...)` | Ném `400`/`404` đúng nhánh lỗi; hợp lệ băm bcrypt (`$2...`) & ghi `RESET_PASSWORD` | Cao | Pass |

### Nhóm 10: Tích hợp Transaction, REST API, Quy mô 320 Users & Zod (`unitOfWork.test.ts`, `api.test.ts` — `TC-082`..`TC-100`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-082** | Giao dịch Atomicity | Rollback toàn bộ thay đổi SQLite khi có ngoại lệ trong `runInTransaction` | SQLite `:memory:` với schema & bảng `categories` | Chèn bản ghi mới trong transaction rồi `throw new Error` | Catch lỗi và `SELECT COUNT(*)` cho thấy bản ghi chưa được lưu | Cao | Pass |
| **TC-083** | Giao dịch Atomicity | Commit thành công (kể cả transaction lồng nhau `SAVEPOINT`) | SQLite `:memory:` | Chạy `runInTransaction` lồng 2 cấp cùng chèn 2 thể loại | Cả 2 thể loại đều tồn tại sau khi commit ngoài cùng hoàn tất | Cao | Pass |
| **TC-084** | Hệ thống / Health | `GET /api/health` trả về trạng thái `200 ok` | Express app khởi tạo từ SQLite `:memory:` | Gửi `GET /api/health` qua Supertest | HTTP `200`, `{ status: 'ok' }` | Trung bình | Pass |
| **TC-085** | UC-10 / API RBAC | Bạn đọc (`READER`) bị chặn thêm sách & lập phiếu mượn (`403`) | Đăng nhập `sv01@thanglong.edu.vn` | Gọi `POST /api/books` và `POST /api/loans` với JWT của `sv01` | Cả 2 endpoint trả HTTP `403` | Cao | Pass |
| **TC-086** | UC-01, UC-08 / API | Thủ thư thêm đầu sách mới + tìm kiếm sách | Đăng nhập `thuthu@thanglong.edu.vn` | `GET /api/books` (130 đầu sách) → `POST /api/books` → `GET /api/books?q=Continuous` | Tạo thành công (`201`) kèm 2 bản sao; tìm kiếm trả về 1 kết quả | Cao | Pass |
| **TC-087** | E2E Lưu thông | Luồng End-to-End: Đặt trước → Gia hạn → Trả sách phạt → Thu phí → Dashboard | `sv01` & `thuthu` cùng dữ liệu seed | `POST /reservations` → `renew` PM-0001 (200) / PM-0003 (400) → `return` PM-0002 → `pay` → `POST /loans` cho `sv02` → `GET /reports/summary` | Khớp toàn bộ tiền phạt và KPI trước/sau giao dịch trên Dashboard | Cao | Pass |
| **TC-088** | UC-10 / API | Admin tạo tài khoản, khóa tài khoản & chặn đăng nhập tài khoản bị khóa | Đăng nhập `admin@thanglong.edu.vn` | `GET /auth/me` (200 / 401 thiếu token) → `POST /users` (201) → `PATCH status=LOCKED` → `POST /auth/login` | Tài khoản bị khóa bị chặn đăng nhập với HTTP `403` | Cao | Pass |
| **TC-089** | UC-02, UC-07, UC-08 | Cập nhật vị trí kệ sách, thêm bản sao, hủy đặt trước & xem phí phạt | `thuthu` & `sv01` | `GET /books/categories` (10) → `PATCH /books/1` → `POST /copies` → đặt & hủy đặt trước → `GET /fines` | Tất cả trả `200`/`201`; đặt trước chuyển `'CANCELLED'` | Trung bình | Pass |
| **TC-090** | UC-10 / API Security | Thủ thư bị chặn tạo tài khoản (cả `ADMIN` lẫn `READER`); Bạn đọc bị chặn Dashboard | `thuthu` & `sv01` | `thuthu` gọi `POST /users` (`ADMIN` & `READER`); `sv01` gọi `GET /reports/summary` | Cả 3 lời gọi đều trả HTTP `403` | Cao | Pass |
| **TC-091** | UC-02 / API Queue | Hết hạn đặt trước `READY` (`lazy expiration`) tự nhường bản sao cho người kế tiếp | `sv01` đặt sách id=5, `thuthu` trả PM-0004 (`sv01` -> `READY`), `sv02` đặt tiếp | Đẩy `expires_at` của `sv01` về hôm qua rồi gọi `GET /api/reservations` | `sv01` thành `'EXPIRED'`, `sv02` tự lên `'READY'`, bản sao giữ `'RESERVED'` | Cao | Pass |
| **TC-092** | UC-05 / API Code | Mã phiếu mượn sinh tuần tự `PM-YYYY-NNNN` và không trùng nhau | `thuthu` lập liên tiếp 2 phiếu mượn mới cho `sv02` | `POST /api/loans` 2 lần liên tiếp | Cả 2 khớp `/^PM-\d{4}-\d{4}$/` và khác mã nhau | Cao | Pass |
| **TC-093** | Seed / API | Dữ liệu mẫu đạt đúng `320` người dùng đủ 3 vai trò & chặn `sv15` (`LOCKED`) | `thuthu` gọi `GET /api/users`; thử đăng nhập `sv15` | Kiểm tra `users.length === 320`, 3 vai trò, và `login(sv15)` | Có đủ 320 user và `ADMIN/LIBRARIAN/READER`; `sv15` trả `403` | Cao | Pass |
| **TC-094** | Kho sách / API | Kho sách gồm `130` đầu sách, `10` thể loại, `>= 90` bản sao (`350` seed) & tìm tiếng Việt | Dữ liệu seed sau reset | Gọi `/categories`, `/books`, `/books?q=Đắc Nhân Tâm` | `categories >= 10`, `books >= 30` (`130` thực tế), tổng bản sao `>= 90`, tìm ra sách Dale Carnegie | Trung bình | Pass |
| **TC-095** | UC-10 / API RBAC | Admin đổi vai trò (hiệu lực JWT ngay), reset MK, khóa tức thời; Thủ thư thêm thể loại | `admin`, `thuthu`, `sv03` | Thủ thư thêm thể loại (201) & bị chặn xóa sách (403); Admin xóa sách trống (200) / có giao dịch (409), nâng `sv03` lên `LIBRARIAN`, reset MK, khóa tức thời | `sv03` dùng JWT cũ xem ngay được Dashboard sau nâng quyền và bị chặn `403` ngay khi bị khóa | Cao | Pass |
| **TC-096** | UC-00 / API Register | Đăng ký bạn đọc (`POST /api/auth/register`), đăng nhập `username` & không lộ `password_hash` | Đăng ký `tamnguyen`, thử sai confirm (`400`), trùng (`409`), login username (`200`), gọi `/api/users` | Kiểm tra phản hồi JSON của `/register`, `/login` và `/users` | Tạo `BD-0001`, không chứa mật khẩu/hash ở bất kỳ response nào | Cao | Pass |
| **TC-097** | Quy mô 320 Users | Kiểm chứng phân bổ `5 ADMIN`, `15 LIBRARIAN`, `300 READER`, `13 LOCKED`, `307 ACTIVE` | Đăng nhập `admin`, gọi `GET /api/users` & `GET /api/users?role=READER` | Đếm vai trò, trạng thái, kiểm tra `Set` duy nhất của `username`, `member_code`, `email` | Đủ `320` định danh duy nhất; lọc `READER` trả đúng `300` bản ghi không chứa `password_hash` | Cao | Pass |
| **TC-098** | Quy mô 320 Users | Đăng nhập thực tế bằng tài khoản thuộc lô `300` user mới bổ sung | Tài khoản mới `admin05`, `TT012`, `sv188@thanglong.edu.vn`, `sv300` (`LOCKED`) | Gửi `POST /api/auth/login` cho cả 4 tài khoản | `admin05` → `ADMIN` (`200`), `TT012` → `LIBRARIAN` (`200`), `sv188` → `READER` `A45288` (`200`), `sv300` → `403` | Cao | Pass |
| **TC-099** | E2E 320 Users | Luồng lưu thông hoàn chỉnh với thủ thư & bạn đọc mới (`thuthu10` ↔ `sv201`) | `thuthu10` & `sv201` từ lô 300 người dùng mới | `thuthu10` lập phiếu cho `sv201` → `sv201` xem & gia hạn lần 1 → `thuthu10` nhận trả đúng hạn | Gia hạn `renew_count=1` (`200`), trả sách `RETURNED`, `fine=null` (`0đ`) | Cao | Pass |
| **TC-100** | Bảo mật / Validation | Zod schema chặn payload sai định dạng (`400`) trên `/register`, `/books`, `/loans`, `/users` | Payload vi phạm kiểu, năm `< 1900`, id âm, role `'SUPERADMIN'` | Gửi tuần tự 4 request sai định dạng tới 4 endpoint chính | Toàn bộ 4 request bị chặn sạch tại lớp Route với HTTP `400` | Cao | Pass |

### Nhóm 11: Tính năng Mở rộng — OPAC Khách, Mượn Online 4 bước, Thẻ, Giá bìa/Thanh lý, Cấu hình, Sao lưu, Quét nhanh, Thông báo & 130 Sách có Ảnh bìa (`extendedFeatures.test.ts` — `TC-101`..`TC-111`)
| Mã TC | UC / Module | Tên ca kiểm thử | Tiền điều kiện & Dữ liệu đầu vào | Các bước thực hiện | Kết quả kỳ vọng | Ưu tiên | Kết quả |
|---|---|---|---|---|---|---|---|
| **TC-101** | Khách OPAC / API | Khách chưa đăng nhập tra cứu sách & chi tiết công khai (`200`), bị chặn mượn (`401`) | Không truyền JWT token | Gọi `GET /books`, `GET /books/1`, `POST /loans/request` | `/books` và `/books/1` trả `200`; `/loans/request` trả `401` | Cao | Pass |
| **TC-102** | UC-04 / Profile API | Độc giả tự cập nhật hồ sơ cá nhân và đổi mật khẩu thành công | Đăng nhập `sv01` với `SinhVien@123` | `PATCH /auth/profile` → `POST /auth/change-password` → đăng nhập MK cũ/mới | MK cũ trả `401`, MK mới trả `200`; đổi lại MK ban đầu thành công | Cao | Pass |
| **TC-103** | UC-05 / Online 4 bước | Quy trình Mượn Online 4 bước: Gửi yêu cầu → Hủy/Từ chối hoàn kho → Duyệt cấp sách | Đăng nhập `sv02` & `thuthu`, chọn đầu sách còn bản sao `AVAILABLE` | `sv02` `POST /loans/request` → hủy (`cancel-request`) hoàn `AVAILABLE` → tạo lại rồi `thuthu` từ chối (`reject`) → tạo lại rồi `thuthu` duyệt (`approve`) | Hủy/từ chối trả bản sao về `AVAILABLE`; duyệt chuyển phiếu `ACTIVE` & bản sao `BORROWED` | Cao | Pass |
| **TC-104** | UC-10, UC-11 / Thẻ ĐG | Chặn mượn khi thẻ bạn đọc hết hạn (`card_expires_at < today`) & Thủ thư gia hạn thẻ `+1` năm | Đặt `card_expires_at = '2020-01-01'` cho `sv02` | `thuthu` thử `POST /loans` (`400`) → gọi `POST /users/:id/renew-card` (`200`) → lập phiếu lại | Chặn khi thẻ hết hạn; sau gia hạn thẻ `card_expires_at > today` & lập phiếu thành công (`201`) | Cao | Pass |
| **TC-105** | UC-06, UC-08 / Giá bìa | Biên mục giá bìa `cover_price`, thanh lý bản sao `DISPOSED` & trả sách hư hỏng tính `% giá bìa` | Đăng nhập `thuthu`, sách `cover_price = 200000` | Thêm sách `cover_price=200000` → thanh lý 1 bản `DISPOSED` (`PATCH /books/copies/:id`) → trả phiếu với `damageCompensationPct=50` | Bản thanh lý `DISPOSED`; trả sách hư hỏng tạo phạt đúng `100.000đ` (`50% * 200k`) | Cao | Pass |
| **TC-106** | UC-09, UC-10 / Settings | Admin cấu hình quy định chung động, sao lưu JSON an toàn & Thủ thư xuất CSV | Đăng nhập `admin`, `thuthu`, `sv01` | `PATCH /settings` (`max_active_loans=6`) → `GET /settings/backup` → `GET /reports/export-csv` | Backup JSON chứa dữ liệu đầy đủ và không chứa `password_hash`; CSV trả `text/csv` | Cao | Pass |
| **TC-107** | UC-01 / OPAC Stats | Trang chủ OPAC công khai `GET /api/books/public-highlights` trả KPI, top sách & quy định (`200`) | Không truyền token | Gọi `GET /api/books/public-highlights` | Trả `totalTitles=130`, `totalCategories=10`, `topBooks`, `default_loan_days=14`, `max_active_loans=5` | Trung bình | Pass |
| **TC-108** | UC-05, UC-06 / Quầy nhanh | Quầy Quét Mã Nhanh: quét mã thẻ + barcode cấp phiếu & quét barcode xem trước trả | Đăng nhập `thuthu`, bản sao `AVAILABLE` | `POST /loans/quick-issue` (`A45102` + `barcode`) → `GET /loans/scan-return-preview?code=...` → mã sai (`404`) | Cấp phiếu `ACTIVE` (`201`) & xem trước trả đúng mã phiếu (`200`); mã thiếu trả `404` | Cao | Pass |
| **TC-109** | UC-02 / Hàng đợi FIFO | Hàng đợi trả `queue_position` & `held_barcode` khi `READY`, chuyển `FULFILLED` khi cấp phiếu | `sv01` đặt sách `id=5`, `sv02` trả `PM-2026-0004` | `POST /reservations` → trả `PM-2026-0004` → kiểm tra `held_barcode` → cấp phiếu 1-click từ giữ chỗ | `sv01` lên `READY` kèm `held_barcode`; sau khi cấp phiếu đặt trước chuyển `'FULFILLED'` | Cao | Pass |
| **TC-110** | UC-04, UC-09 / Thông báo | `GET /api/notifications` cảnh báo quá hạn/nợ phạt cho Độc giả & tổng hợp cho Thủ thư | `sv01` (quá hạn), `sv08` (`45.000đ`), `thuthu` | Gọi `GET /api/notifications` cho 3 tài khoản | `sv01` & `sv08` `eligible=false` kèm cảnh báo; `thuthu` nhận tổng hợp điều hành (`readerSummary=null`) | Trung bình | Pass |
| **TC-111** | UC-01, UC-08 / Ảnh bìa | Danh mục `130` đầu sách ISBN duy nhất, `100% cover_url`, `/cover.svg` (`200`) & tự gán bìa khi thêm sách | Đăng nhập `thuthu` | `GET /books` (130 ISBN duy nhất, 100% `cover_url`) → `GET /books/1/cover.svg` & `/130/cover.svg` → `POST /books` không truyền `cover_url` | Endpoint SVG trả `image/svg+xml` chứa `<svg`; sách mới tự động gán `/api/books/:id/cover.svg` | Cao | Pass |
