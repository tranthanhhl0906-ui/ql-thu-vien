# Phần 5: Kiểm thử Phần mềm & Đảm bảo Chất lượng (Chương 7)

## 5.1. Chiến lược Kiểm thử
Dự án áp dụng tháp kiểm thử gồm 3 lớp với bộ công cụ **Vitest + v8 Coverage + Supertest**:
1. **Kiểm thử đơn vị miền nghiệp vụ (Domain Unit Test):** Kiểm thử hàm thuần `calculateLateFine` và `loanPolicy` không cần CSDL.
2. **Kiểm thử đơn vị tầng Service với Mock Repository (`tests/unit/loanService.test.ts`):** Cô lập `LoanService` bằng mock (`vi.fn()`) cho 6 interface repository, kiểm thử các kịch bản nghiệp vụ phức tạp mà không phụ thuộc SQLite thật.
3. **Kiểm thử tích hợp REST API End-to-End (`tests/integration/api.test.ts`):** Sử dụng `supertest` gọi trực tiếp Express app kết nối SQLite `:memory:` đã nạp seed dữ liệu, kiểm chứng RBAC, CRUD sách, đặt trước, gia hạn, trả sách tính phạt, thu phí và thống kê Dashboard.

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

### Chức năng 2 & 3: Điều kiện Mượn sách (`canBorrowBook`) & Gia hạn (`canRenewLoan`)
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

## 5.4. Kết quả Thực thi Kiểm thử & Độ bao phủ (v8 Coverage)

Kết quả đo trực tiếp từ lệnh `npm run test:coverage`:
- **Tổng số bộ test:** **4/4 test files PASS**
- **Tổng số test cases:** **40/40 tests PASS** (0 skipped, 0 failed)
  - `tests/unit/fineCalculator.test.ts`: **14 tests PASS**
  - `tests/unit/loanPolicy.test.ts`: **14 tests PASS**
  - `tests/unit/loanService.test.ts`: **6 tests PASS** (Mock Repositories)
  - `tests/integration/api.test.ts`: **6 tests PASS** (REST API + SQLite `:memory:`)

| Phạm vi mã nguồn (`src/server`) | % Statements | % Branch | % Functions | % Lines |
|---|---:|---:|---:|---:|
| **Toàn bộ Server (`All files`)** | **82.63%** | **69.65%** | **99.02%** | **82.63%** |
| `server/domain/` (`fineCalculator`, `loanPolicy`, `errors`) | **97.15%** | **95.08%** | **100%** | **97.15%** |
| ↳ Riêng `fineCalculator.ts` (TDD) | **100%** | **100%** | **100%** | **100%** |
| `server/repositories/sqlite/` | **96.26%** | **80.45%** | **100%** | **96.26%** |
| `server/services/` | **89.05%** | **49.05%** | **100%** | **89.05%** |
| `server/routes/` | **89.17%** | **64.70%** | **100%** | **89.17%** |

## 5.5. Tích hợp Liên tục (CI — GitHub Actions)
Cấu hình tại [`.github/workflows/ci.yml`](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/.github/workflows/ci.yml) tự động chạy trên mỗi `push` và `pull_request` nhánh `main`:
1. `npm ci`
2. `npm run typecheck` (`tsc --noEmit`)
3. `npm run test:coverage` (`vitest run --coverage`)
4. `npm run build` (`vite build`)
