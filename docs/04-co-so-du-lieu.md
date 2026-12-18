# Phần 4: Kiến trúc Hệ thống & Cơ sở dữ liệu (Chương 6)

## 4.1. Kiến trúc 4 tầng & Nguyên lý Thiết kế (Parnas)

```mermaid
flowchart TB
    Client["1. Tầng Giao diện (React 18 SPA — 8 màn hình)<br/>src/client/pages/* & components/*"] -->|"HTTP/JSON + JWT"| Routes["2. Tầng API Routes & RBAC (Express + Zod · 9 nhóm Route · 32 quyền)<br/>src/server/routes/*"]
    Routes --> Services["3. Tầng Nghiệp vụ & Domain thuần<br/>src/server/services/* & src/server/domain/*<br/>(bookCoverSvg, dateUtils, codeFormat, fineCalculator, loanPolicy, permissions)"]
    Services -->|"Chỉ phụ thuộc Interface<br/>(IUserRepository, ILoanRepository, ISettingsRepository, IUnitOfWork...)"| Repos["4. Tầng Truy cập Dữ liệu (SQLite Repositories + UoW)<br/>src/server/repositories/sqlite/*"]
    Repos --> DB[("SQLite 3NF Database (9 bảng)<br/>database/qlthuvien.db")]
```

### Trả lời câu hỏi thiết kế Chương 5–6: *"Nếu đổi hệ quản trị CSDL từ SQLite sang SQL Server/PostgreSQL thì phải sửa ở đâu?"*
- Nhờ áp dụng **nguyên lý che giấu thông tin (Parnas)** và đảo ngược phụ thuộc qua [interfaces.ts](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/src/server/repositories/interfaces.ts):
  - Toàn bộ tầng **Domain** (`fineCalculator.ts`, `loanPolicy.ts`, `dateUtils.ts`, `codeFormat.ts`, `permissions.ts`, `bookCoverSvg.ts`, `errors.ts`) và **Services** (`authService.ts`, `bookService.ts`, `loanService.ts`, `reservationService.ts`, `fineService.ts`, `userService.ts`, `reportService.ts`, `settingsService.ts`, `notificationService.ts`) **không hề import `node:sqlite` hay bất kỳ file nào trong `repositories/sqlite/`**.
  - Cơ chế giao dịch nguyên tử được trừu tượng hóa qua `IUnitOfWork` (`runInTransaction`), cài đặt cụ thể bằng `SqliteUnitOfWork` (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`).
  - **Minh chứng tự động:** Bài kiểm thử kiến trúc [architecture.test.ts](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/tests/unit/architecture.test.ts) quét mọi file `.ts` trong `domain/` và `services/` để bảo đảm `0%` phụ thuộc `sqlite`, và [unitOfWork.test.ts](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/tests/integration/unitOfWork.test.ts) chứng minh transaction rollback toàn phần khi có lỗi.
  - Khi đổi sang SQL Server/PostgreSQL, nhóm **chỉ cần viết lại phần cài đặt trong `src/server/repositories/`** và đấu nối ở `app.ts`; tầng Domain, Services, Routes và React UI giữ nguyên.

---

## 4.2. Sơ đồ Thực thể Liên kết (ERD — 9 Bảng Chuẩn hóa 3NF)

```mermaid
erDiagram
    users ||--o{ loans : "mượn (reader_id)"
    users ||--o{ loans : "duyệt/lập phiếu (librarian_id)"
    users ||--o{ reservations : "đặt trước"
    users ||--o{ audit_logs : "thực hiện"
    categories ||--o{ books : "phân loại"
    books ||--o{ book_copies : "có bản sao"
    books ||--o{ reservations : "được đặt trước"
    book_copies ||--o{ loans : "được mượn"
    book_copies ||--o{ reservations : "giữ chỗ (held_copy_id)"
    loans ||--o| fines : "phát sinh phạt (1 - 0..1)"

    users {
        INTEGER id PK
        TEXT username UK
        TEXT member_code UK
        TEXT full_name
        TEXT email UK
        TEXT password_hash
        TEXT role
        TEXT phone
        TEXT status
        TEXT card_expires_at
        TEXT created_at
    }
    categories {
        INTEGER id PK
        TEXT code UK
        TEXT name UK
        TEXT description
    }
    books {
        INTEGER id PK
        TEXT isbn UK
        TEXT title
        TEXT author
        TEXT publisher
        INTEGER publish_year
        INTEGER category_id FK
        TEXT shelf_location
        TEXT description
        TEXT cover_color
        TEXT cover_url
        INTEGER cover_price
        TEXT created_at
    }
    book_copies {
        INTEGER id PK
        INTEGER book_id FK
        TEXT barcode UK
        TEXT condition
        TEXT status
        TEXT acquired_at
    }
    loans {
        INTEGER id PK
        TEXT loan_code UK
        INTEGER reader_id FK
        INTEGER copy_id FK
        INTEGER librarian_id FK_NULL
        TEXT borrowed_at
        TEXT due_date
        TEXT returned_at
        INTEGER renew_count
        TEXT status
        TEXT note
    }
    reservations {
        INTEGER id PK
        INTEGER reader_id FK
        INTEGER book_id FK
        INTEGER held_copy_id FK_NULL
        TEXT reserved_at
        TEXT expires_at
        TEXT status
    }
    fines {
        INTEGER id PK
        INTEGER loan_id FK_UK
        INTEGER days_late
        INTEGER amount
        TEXT reason
        TEXT status
        TEXT created_at
        TEXT paid_at
    }
    audit_logs {
        INTEGER id PK
        INTEGER actor_id FK
        TEXT action
        TEXT entity_type
        INTEGER entity_id
        TEXT detail
        TEXT created_at
    }
    system_settings {
        TEXT key PK
        TEXT value
        TEXT updated_at
    }
```

---

## 4.3. Chuẩn hóa 3NF & 3 Quyết định Thiết kế Quan trọng

1. **Loại bỏ `fines.reader_id` để đạt chuẩn 3NF nghiêm ngặt:**
   - Bảng `fines` chỉ lưu `loan_id` (`UNIQUE`, quan hệ `1 - 0..1`), không lưu dư thừa `reader_id` vì `loan_id -> loans.reader_id` là phụ thuộc bắc cầu. Thông tin `reader_id`, `reader_name`, `reader_code` được suy xuất chuẩn xác qua `JOIN loans` và `JOIN users`.
2. **Trạng thái quá hạn là thuộc tính suy diễn, không lưu cứng `OVERDUE`:**
   - Cột `loans.status` nhận một trong 4 trạng thái nghiệp vụ sạch `('REQUESTED', 'ACTIVE', 'RETURNED', 'REJECTED')`. Một phiếu bị quá hạn khi và chỉ khi `status = 'ACTIVE' AND due_date < today` — không bị dữ liệu stale khi qua ngày mới.
3. **Tách rạch ròi `book_copies.condition` và `book_copies.status`:**
   - `condition` mô tả tình trạng vật lý (`NEW`, `GOOD`, `FAIR`, `DAMAGED`).
   - `status` mô tả trạng thái lưu thông (`AVAILABLE`, `BORROWED`, `RESERVED`, `LOST`, `DISPOSED`). Khi báo mất hoặc thanh lý, chỉ `status` chuyển sang `'LOST'`/`'DISPOSED'`, bảo toàn lịch sử tình trạng vật lý và tách biệt đầu sách khỏi tồn kho khả dụng.

---

## 4.4. Từ điển Dữ liệu (Data Dictionary — 9 Bảng)
1. **`users`** (`320` bản ghi mẫu): Lưu bạn đọc, thủ thư, quản trị viên. Gồm `username UNIQUE`, `member_code UNIQUE`, `email UNIQUE`, `password_hash` (bcrypt), `role IN ('READER','LIBRARIAN','ADMIN')`, `status IN ('ACTIVE','LOCKED')`, `card_expires_at` (mặc định `'2027-12-31'`).
2. **`categories`** (`10` thể loại): `CNPM`, `CSDL`, `CTDL`, `WEB`, `AI`, `KNM`, `KTQL`, `VHVN`, `VHTG`, `LSDT`.
3. **`books`** (`130` đầu sách): Gồm `isbn UNIQUE`, `title`, `author`, `publisher`, `publish_year` (`1900–2100`), `category_id` FK, `shelf_location`, `cover_color`, `cover_url` (`100%` đầu sách có ảnh bìa OpenLibrary hoặc `/api/books/:id/cover.svg`), `cover_price >= 0`.
4. **`book_copies`** (`350` bản sao vật lý): `barcode UNIQUE` (`TLU-BK-001`..`TLU-BK-350`), `condition` (`NEW/GOOD/FAIR/DAMAGED`), `status` (`AVAILABLE/BORROWED/RESERVED/LOST/DISPOSED`), `book_id` FK `ON DELETE CASCADE`.
5. **`loans`** (`14` phiếu mẫu): `loan_code UNIQUE` (`PM-YYYY-NNNN`), `reader_id`, `copy_id`, `librarian_id NULL` (`REQUESTED` chưa có thủ thư duyệt), `renew_count CHECK (0..2)`, `status IN ('REQUESTED','ACTIVE','RETURNED','REJECTED')`.
6. **`reservations`** (`4` phiếu mẫu): `reader_id`, `book_id`, `held_copy_id NULL` (`ON DELETE SET NULL`), `status IN ('PENDING','READY','FULFILLED','CANCELLED','EXPIRED')`, kèm `idx_reservations_status_expires` phục vụ quét hết hạn nhanh.
7. **`fines`** (`4` phiếu mẫu): `loan_id` FK `UNIQUE`, `days_late >= 0`, `amount >= 0`, `status IN ('UNPAID','PAID','WAIVED')`.
8. **`audit_logs`** (`10+` bản ghi): Nhật ký kiểm toán mọi thao tác nghiệp vụ (`actor_id`, `action`, `entity_type`, `entity_id`, `detail`).
9. **`system_settings`** (`10` tham số): Lưu cấu hình động của thư viện (`max_active_loans = 5`, `default_loan_days = 14`, `renew_extra_days = 7`, `max_renew_count = 2`, `reservation_hold_days = 3`, `fine_tier1_rate = 5000`, `fine_tier2_rate = 10000`, `fine_tier3_rate = 15000`, `max_fine_cap = 200000`, `lost_compensation_pct = 100`).

File định nghĩa SQL đầy đủ nằm tại [database/schema.sql](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/database/schema.sql).
