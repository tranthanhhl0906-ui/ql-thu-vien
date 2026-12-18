# Phần 5: Kiểm thử Phần mềm & Đảm bảo Chất lượng (Chương 7)

## 5.1. Chiến lược Kiểm thử
Dự án áp dụng tháp kiểm thử gồm 3 lớp với bộ công cụ **Vitest + v8 Coverage + Supertest**, được đặc tả chi tiết kèm **Master Test Plan & 100 Test Cases (`TC-001`..`TC-100`)** tại [docs/07-test-plan-va-100-testcase.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/07-test-plan-va-100-testcase.md) và file Excel tổng hợp kết quả thực thi tại [docs/QLThuVien-TestPlan-100-TestCases.xlsx](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/QLThuVien-TestPlan-100-TestCases.xlsx):
1. **Kiểm thử đơn vị miền nghiệp vụ & kiến trúc (Unit Tests):**
   - `fineCalculator.test.ts` (14 TC): kiểm thử hàm thuần tính phạt, tịnh tiến ngày lễ/Chủ nhật.
   - `loanPolicy.test.ts` (14 TC): kiểm thử điều kiện mượn, gia hạn, đặt trước.
   - `codeFormat.test.ts` (5 TC): kiểm thử sinh mã tuần tự `PM-YYYY-NNNN`, `TLU-BK-NNN`, `BD-NNNN`, `getTodayIso` và `AppError`.
   - `permissions.test.ts` (5 TC): kiểm thử ma trận phân quyền RBAC 3 vai trò, tính duy nhất `PERMISSION_CATALOG` và defensive copy.
   - `architecture.test.ts` (1 TC): fitness test kiểm tra tự động toàn bộ `src/server/domain/` và `src/server/services/` không có bất kỳ câu lệnh import/require nào phụ thuộc SQLite.
2. **Kiểm thử đơn vị tầng Service với Mock Repositories & Anti-Exposure:**
   - `authSecurity.test.ts` (10 TC): quét tĩnh đảm bảo không hardcode mật khẩu trong `src/client/`, cấm `SELECT * FROM users` ở `src/server/`, kiểm thử đăng ký / đăng nhập `AuthService`.
   - `bookReportService.test.ts` (10 TC): kiểm thử `BookService` (thể loại, sách, bản sao, xóa sách RBAC/409) và `ReportService.getSummary`.
   - `loanService.test.ts` (8 TC), `reservationService.test.ts` (7 TC), `fineUserService.test.ts` (7 TC): cô lập hoàn toàn các service bằng `vi.fn()` cho các repository interface và mock `IUnitOfWork`, bao phủ đầy đủ nhánh thành công lẫn nhánh lỗi (`400/403/404/409`, mất sách, hủy `READY`, hết hạn hàng đợi, quản trị tài khoản).
3. **Kiểm thử tích hợp Transaction & REST API End-to-End:**
   - `unitOfWork.test.ts` (2 TC): chứng minh `SqliteUnitOfWork` rollback toàn phần khi có ngoại lệ và commit chuẩn khi lồng nhau.
   - `api.test.ts` (17 TC): dùng `supertest` gọi Express app với SQLite `:memory:` kiểm chứng RBAC chặt, CRUD sách (**30 đầu sách, 90 bản sao**), đặt trước, gia hạn, trả sách tính phạt, thu phí, **hết hạn đặt trước tự động chuyển sang người kế tiếp**, **sinh mã phiếu tuần tự**, **đăng ký & đăng nhập bằng username không lộ `password_hash`**, **Zod validation (400)** và **bộ 320 người dùng đủ 3 vai trò (5 Admin, 15 Thủ thư, 300 Bạn đọc / 13 tài khoản LOCKED)**.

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
| **TC-LP-03** | `canBorrowBook` | Có `1` phí phạt chưa đóng / `1` phiếu quá hạn / tài khoản `LOCKED` | `allowed: false` | Pass |
| **TC-LP-04** | `canRenewLoan` | `renewCount = 1`, `today = dueDate`, không có đặt trước | `allowed: true` | Pass |
| **TC-LP-05** | `canRenewLoan` | `renewCount = 2` (vượt giới hạn) hoặc trễ `1` ngày hoặc có đặt trước | `allowed: false` | Pass |

---

## 5.3. Minh chứng Phát triển Hướng kiểm thử (TDD — Red → Green → Refactor)
Quy trình TDD cho `FineCalculator` được lưu vết trực tiếp trên lịch sử Git của nhánh `main`:
1. **`8cf9ed4`** (`test(tdd-red): add equivalence and boundary unit tests for FineCalculator`) — Viết trước 14 test case kèm stub; chạy Vitest ghi nhận **12 failed | 2 passed (14)**.
2. **`b12c001`** (`feat(tdd-green): implement FineCalculator with tiered fines, cap, and holiday grace rules`) — Cài đặt logic vừa đủ để **14/14 test PASS**.
3. **`a6ad0e5`** (`refactor(tdd-refactor): extract holiday grace helper and policy constants in FineCalculator`) — Tái cấu trúc tách `FINE_POLICY`, `adjustDueDateForHolidays`, `diffCalendarDays` và xác nhận **14/14 test vẫn PASS**.

---

## 5.4. Kết quả Thực thi Kiểm thử & Độ bao phủ (v8 Coverage — Phiên bản v1.2.0)

Kết quả đo trực tiếp từ lệnh `npm run test:coverage`:
- **Tổng số bộ test:** **12/12 test files PASS**
- **Tổng số test cases:** **100/100 tests PASS** (0 skipped, 0 failed — chi tiết tại [docs/07-test-plan-va-100-testcase.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/07-test-plan-va-100-testcase.md))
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

| Phạm vi mã nguồn (`src/server`) | % Statements | % Branch | % Functions | % Lines |
|---|---:|---:|---:|---:|
| **Toàn bộ Server (`All files`)** | **89.28%** | **84.17%** | **97.85%** | **89.28%** |
| `server/domain/` (`fineCalculator`, `loanPolicy`, `dateUtils`, `codeFormat`, `errors`, `permissions`) | **99.55%** | **98.55%** | **100%** | **99.55%** |
| ↳ Riêng `fineCalculator.ts` (TDD) | **100%** | **100%** | **100%** | **100%** |
| `server/services/` | **96.92%** | **86.38%** | **100%** | **96.92%** |
| ↳ Riêng `authService.ts`, `bookService.ts`, `fineService.ts`, `reportService.ts`, `reservationQueue.ts` | **100%** | **82.35–100%** | **100%** | **100%** |
| ↳ Riêng `reservationService.ts` | **98.49%** | **88.23%** | **100%** | **98.49%** |
| `server/repositories/sqlite/` | **97.12%** | **83.07%** | **98.57%** | **97.12%** |
| `server/routes/` | **92.03%** | **71.42%** | **100%** | **92.03%** |

## 5.5. Tích hợp Liên tục (CI — GitHub Actions)
Cấu hình tại [`.github/workflows/ci.yml`](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/.github/workflows/ci.yml) tự động chạy trên mỗi `push` và `pull_request` nhánh `main`:
1. `npm ci`
2. `npm run typecheck` (`tsc --noEmit`)
3. `npm run test:coverage` (`vitest run --coverage`)
4. `npm run build` (`vite build`)
