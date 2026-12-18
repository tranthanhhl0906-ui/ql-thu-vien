# Phần 5: Kiểm thử Phần mềm & Đảm bảo Chất lượng (Chương 7)

## 5.1. Chiến lược Kiểm thử
Dự án áp dụng tháp kiểm thử gồm 3 lớp với bộ công cụ **Vitest `2.1.9` + `@vitest/coverage-v8` + `Supertest`**, được đặc tả chi tiết kèm **Master Test Plan & 111 Test Cases (`TC-001`..`TC-111`)** tại [docs/07-test-plan-va-100-testcase.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/07-test-plan-va-100-testcase.md) và file Excel tổng hợp kết quả thực thi tại [docs/QLThuVien-TestPlan-100-TestCases.xlsx](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/QLThuVien-TestPlan-100-TestCases.xlsx):

1. **Lớp 1 — Kiểm thử Đơn vị Miền nghiệp vụ & Kiến trúc (39 TC — 5 file):**
   - `fineCalculator.test.ts` (14 TC): kiểm thử hàm thuần tính phạt, mức trần `200.000đ`, tịnh tiến ngày lễ/Chủ nhật.
   - `loanPolicy.test.ts` (14 TC): kiểm thử điều kiện mượn (`< 5` cuốn, không nợ phạt, không quá hạn), gia hạn (`< 2` lần), đặt trước.
   - `codeFormat.test.ts` (5 TC): kiểm thử sinh mã tuần tự `PM-YYYY-NNNN`, `TLU-BK-NNN`, `BD-NNNN`, `getTodayIso` và `AppError`.
   - `permissions.test.ts` (5 TC): kiểm thử ma trận phân quyền RBAC 3 vai trò (`7 / 24 / 32` quyền), tính duy nhất `PERMISSION_CATALOG` và defensive copy.
   - `architecture.test.ts` (1 TC): fitness test kiểm tra tự động toàn bộ `src/server/domain/` và `src/server/services/` không import/require `sqlite`.

2. **Lớp 2 — Kiểm thử Đơn vị tầng Service với Mock Repositories & Anti-Exposure (42 TC — 5 file):**
   - `authSecurity.test.ts` (10 TC): quét tĩnh đảm bảo `0` mật khẩu hardcode/`password_hash` trong `src/client/`, cấm `SELECT * FROM users` ở `src/server/`, kiểm thử `AuthService.register` / `login` / `getProfile`.
   - `bookReportService.test.ts` (10 TC): kiểm thử `BookService` (thể loại, sách, bản sao, xóa sách RBAC/409) và `ReportService.getSummary`.
   - `loanService.test.ts` (8 TC), `reservationService.test.ts` (7 TC), `fineUserService.test.ts` (7 TC): cô lập hoàn toàn các service bằng `vi.fn()` và mock `IUnitOfWork`, bao phủ đầy đủ nhánh thành công lẫn nhánh lỗi (`400/403/404/409`, mất sách, hủy `READY`, hết hạn hàng đợi, phân quyền & đổi mật khẩu).

3. **Lớp 3 — Kiểm thử Tích hợp Transaction & REST API End-to-End (30 TC — 3 file):**
   - `unitOfWork.test.ts` (2 TC): chứng minh `SqliteUnitOfWork` rollback toàn phần khi có ngoại lệ và commit chuẩn với `SAVEPOINT` lồng nhau.
   - `api.test.ts` (17 TC): dùng `supertest` gọi Express app với SQLite `:memory:` kiểm chứng RBAC chặt, CRUD sách (**130 đầu sách, 10 thể loại, >= 90 bản sao**), đặt trước, gia hạn, trả sách tính phạt, thu phí, hết hạn đặt trước tự chuyển lượt, sinh mã phiếu tuần tự, đăng ký bạn đọc `BD-0001` & đăng nhập không lộ `password_hash`, Zod validation (`400`) và bộ **320 người dùng** (5 Admin, 15 Thủ thư, 300 Bạn đọc / 13 `LOCKED`).
   - `extendedFeatures.test.ts` (11 TC): kiểm chứng Khách OPAC (`public-highlights` trả `130` đầu sách, bị chặn `401` khi mượn), tự cập nhật hồ sơ & đổi mật khẩu, quy trình mượn online 4 bước (`REQUESTED` → hủy/từ chối hoàn kho → duyệt `ACTIVE`), chặn thẻ hết hạn & gia hạn thẻ `+1` năm, thanh lý `DISPOSED` & đền bù hư hỏng `% giá bìa`, Admin cấu hình `system_settings` & sao lưu JSON, Thủ thư xuất CSV, Quầy Quét Mã Nhanh (`quick-issue` / `scan-return-preview`), `queue_position` & `held_barcode`, thông báo `/api/notifications`, và **130 đầu sách có ISBN duy nhất, 100% `cover_url`, endpoint `GET /api/books/:id/cover.svg` + tự động gán bìa khi thêm sách mới**.

---

## 5.2. Thiết kế Ca kiểm thử Hộp đen (Phân lớp tương đương & Giá trị biên)

### Chức năng 1: Tính phí phạt quá hạn (`calculateLateFine`)
| Mã TC | Lớp tương đương / Biên | Đầu vào (`dueDate`, `returnDate`, `holidays`) | Kỳ vọng (`daysLate`, `amount`) | Kết quả |
|---|---|---|---|---|
| **TC-FC-01** | Trả trước hạn (`< 0` ngày) | `2026-06-10`, `2026-06-08` | `0 ngày`, `0đ` | Pass |
| **TC-FC-02** | Biên đúng hạn (`= 0` ngày) | `2026-06-10`, `2026-06-10` | `0 ngày`, `0đ` | Pass |
| **TC-FC-03** | Biên dưới bậc 1 (`1` ngày) | `2026-06-10`, `2026-06-11` | `1 ngày`, `5.000đ` | Pass |
| **TC-FC-04** | Biên trên bậc 1 (`7` ngày) | `2026-06-10`, `2026-06-17` | `7 ngày`, `35.000đ` | Pass |
| **TC-FC-05** | Biên dưới bậc 2 (`8` ngày) | `2026-06-10`, `2026-06-18` | `8 ngày`, `45.000đ` | Pass |
| **TC-FC-06** | Biên trên bậc 2 (`14` ngày) | `2026-06-10`, `2026-06-24` | `14 ngày`, `105.000đ` | Pass |
| **TC-FC-07** | Biên dưới bậc 3 (`15` ngày) | `2026-06-10`, `2026-06-25` | `15 ngày`, `120.000đ` | Pass |
| **TC-FC-08** | Biên trên bậc 3 (`20` ngày) | `2026-06-10`, `2026-06-30` | `20 ngày`, `195.000đ` | Pass |
| **TC-FC-09** | Biên vượt trần (`21` ngày & `60` ngày) | `2026-06-10`, `2026-07-01` / `2026-08-09` | Chặn trần `200.000đ` | Pass |
| **TC-FC-10** | Hạn rơi vào Lễ `02/09` | `2026-09-02`, `2026-09-03` | Tịnh tiến sang `2026-09-03` → `0đ` | Pass |
| **TC-FC-11** | Hạn rơi vào Chủ nhật | `2026-06-14`, `2026-06-15` | Tịnh tiến sang `2026-06-15` → `0đ` | Pass |
| **TC-FC-12** | Lễ + Nghỉ bù + Chủ nhật liên tiếp | `2026-05-01`, `2026-05-04`, `['2026-05-02']` | Tịnh tiến sang `2026-05-04` → `0đ` | Pass |
| **TC-FC-13** | Đầu vào sai định dạng / ngày ảo | `'invalid-date'` hoặc `'2026-02-30'` | Ném ngoại lệ `Error` | Pass |

### Chức năng 2 & 3: Điều kiện Mượn sách (`UC-11`) & Gia hạn (`UC-03`)
| Mã TC | Hàm kiểm thử | Tình huống biên / điều kiện | Kỳ vọng | Kết quả |
|---|---|---|---|---|
| **TC-LP-01** | `canBorrowBook` | Đang mượn `4` cuốn (cận biên dưới 5) | `allowed: true` | Pass |
| **TC-LP-02** | `canBorrowBook` | Đang mượn `5` cuốn (đạt trần 5) | `allowed: false` | Pass |
| **TC-LP-03** | `canBorrowBook` | Có `1` phí phạt chưa đóng / `1` phiếu quá hạn / tài khoản `LOCKED` / thẻ hết hạn | `allowed: false` | Pass |
| **TC-LP-04** | `canRenewLoan` | `renewCount = 1`, `today = dueDate`, không có đặt trước | `allowed: true` | Pass |
| **TC-LP-05** | `canRenewLoan` | `renewCount = 2` (vượt giới hạn) hoặc trễ `1` ngày hoặc có đặt trước | `allowed: false` | Pass |

---

## 5.3. Minh chứng Phát triển Hướng kiểm thử (TDD — Red → Green → Refactor)
Quy trình TDD cho `FineCalculator` được lưu vết trực tiếp trên lịch sử Git của nhánh `main`:
1. **`8cf9ed4`** (`test(tdd-red): add equivalence and boundary unit tests for FineCalculator`) — Viết trước 14 test case kèm stub; chạy Vitest ghi nhận **12 failed | 2 passed (14)**.
2. **`b12c001`** (`feat(tdd-green): implement FineCalculator with tiered fines, cap, and holiday grace rules`) — Cài đặt logic vừa đủ để **14/14 test PASS**.
3. **`a6ad0e5`** (`refactor(tdd-refactor): extract holiday grace helper and policy constants in FineCalculator`) — Tái cấu trúc tách `FINE_POLICY`, `adjustDueDateForHolidays`, `diffCalendarDays` và xác nhận **14/14 test vẫn PASS**.

---

## 5.4. Kết quả Thực thi Kiểm thử & Độ bao phủ (v8 Coverage — Phiên bản v1.3.0)

Kết quả đo trực tiếp từ lệnh `npm run test:coverage`:
- **Tổng số bộ test:** **13/13 test files PASS**
- **Tổng số test cases:** **111/111 tests PASS** (0 skipped, 0 failed — chi tiết tại [docs/07-test-plan-va-100-testcase.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/07-test-plan-va-100-testcase.md))
  - `tests/unit/fineCalculator.test.ts`: **14 tests PASS**
  - `tests/unit/loanPolicy.test.ts`: **14 tests PASS**
  - `tests/unit/codeFormat.test.ts`: **5 tests PASS**
  - `tests/unit/permissions.test.ts`: **5 tests PASS**
  - `tests/unit/architecture.test.ts`: **1 test PASS** (Kiểm tra tách tầng Parnas)
  - `tests/unit/authSecurity.test.ts`: **10 tests PASS** (Anti-exposure + AuthService)
  - `tests/unit/bookReportService.test.ts`: **10 tests PASS** (BookService + ReportService)
  - `tests/unit/loanService.test.ts`: **8 tests PASS** (Mock Repositories)
  - `tests/unit/reservationService.test.ts`: **7 tests PASS** (Mock Repositories)
  - `tests/unit/fineUserService.test.ts`: **7 tests PASS** (Mock Repositories)
  - `tests/integration/unitOfWork.test.ts`: **2 tests PASS** (Transaction rollback & commit)
  - `tests/integration/api.test.ts`: **17 tests PASS** (REST API + SQLite `:memory:` + 320 users)
  - `tests/integration/extendedFeatures.test.ts`: **11 tests PASS** (OPAC, Online 4 bước, Thẻ, Giá bìa/Thanh lý, Cấu hình, Sao lưu, Quét nhanh, Thông báo & 130 sách có bìa)

| Phạm vi mã nguồn (`src/server`) | % Statements | % Branch | % Functions | % Lines |
|---|---:|---:|---:|---:|
| **Toàn bộ Server (`All files`)** | **89.85%** | **76.70%** | **98.27%** | **89.85%** |
| `server/domain/` (`fineCalculator`, `loanPolicy`, `bookCoverSvg`, `dateUtils`, `codeFormat`, `errors`, `permissions`) | **97.37%** | **86.23%** | **100%** | **97.37%** |
| ↳ Riêng `fineCalculator.ts`, `codeFormat.ts`, `dateUtils.ts`, `permissions.ts`, `errors.ts` | **100%** | **100%** | **100%** | **100%** |
| `server/repositories/sqlite/` | **97.78%** | **81.17%** | **98.75%** | **97.78%** |
| `server/services/` | **90.14%** | **75.18%** | **100%** | **90.14%** |
| ↳ Riêng `bookService`, `fineService`, `reportService`, `reservationQueue` | **100%** | **78.26–100%** | **100%** | **100%** |
| `server/routes/` | **89.85%** | **67.64%** | **100%** | **89.85%** |

## 5.5. Tích hợp Liên tục (CI — GitHub Actions)
Cấu hình tại [`.github/workflows/ci.yml`](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/.github/workflows/ci.yml) tự động chạy trên mỗi `push` và `pull_request` nhánh `main`:
1. `npm ci`
2. `npm run typecheck` (`tsc --noEmit`)
3. `npm run test:coverage` (`vitest run --coverage`)
4. `npm run build` (`vite build`)
