# Phần 4: Kiến trúc Hệ thống & Cơ sở dữ liệu (Chương 6)

## 4.1. Kiến trúc 4 tầng & Nguyên lý Thiết kế (Parnas)

```mermaid
flowchart TB
    Client["1. Tầng Giao diện (React SPA)<br/>src/client/pages/*"] -->|"HTTP/JSON + JWT"| Routes["2. Tầng API Routes & RBAC (Express + Zod)<br/>src/server/routes/*"]
    Routes --> Services["3. Tầng Nghiệp vụ & Domain thuần<br/>src/server/services/* & src/server/domain/*<br/>(dateUtils, codeFormat, fineCalculator, loanPolicy)"]
    Services -->|"Chỉ phụ thuộc Interface<br/>(IUserRepository, ILoanRepository, IUnitOfWork...)"| Repos["4. Tầng Truy cập Dữ liệu (SQLite Repositories + UoW)<br/>src/server/repositories/sqlite/*"]
    Repos --> DB[("SQLite 3NF Database<br/>database/qlthuvien.db")]
```

### Trả lời câu hỏi thiết kế Chương 5–6: *"Nếu đổi hệ quản trị CSDL từ SQLite sang SQL Server/PostgreSQL thì phải sửa ở đâu?"*
- Nhờ áp dụng **nguyên lý che giấu thông tin (Parnas)** và đảo ngược phụ thuộc qua [interfaces.ts](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/src/server/repositories/interfaces.ts):
  - Toàn bộ tầng **Domain** (`fineCalculator.ts`, `loanPolicy.ts`, `dateUtils.ts`, `codeFormat.ts`) và **Services** (`loanService.ts`, `reservationService.ts`, `bookService.ts`, `fineService.ts`, `userService.ts`, `reportService.ts`) **không hề import `node:sqlite` hay bất kỳ file nào trong `repositories/sqlite/`**.
  - Cơ chế giao dịch nguyên tử được trừu tượng hóa qua `IUnitOfWork` (`runInTransaction`), cài đặt cụ thể bằng `SqliteUnitOfWork` (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`).
  - **Minh chứng tự động:** Bài kiểm thử kiến trúc [architecture.test.ts](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/tests/unit/architecture.test.ts) quét mọi file `.ts` trong `domain/` và `services/` để bảo đảm không tồn tại phụ thuộc `sqlite`, và [unitOfWork.test.ts](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/tests/integration/unitOfWork.test.ts) chứng minh transaction rollback toàn phần khi có lỗi.
  - Do đó, khi đổi sang SQL Server/PostgreSQL, nhóm **chỉ cần viết lại phần cài đặt trong `src/server/repositories/`** và đấu nối ở composition root `app.ts`; tầng Domain, Services, Routes và React UI không phải sửa đổi.

---

## 4.2. Sơ đồ Thực thể Liên kết (ERD — 8 Bảng Chuẩn hóa 3NF)

```mermaid
erDiagram
    users ||--o{ loans : "mượn (reader_id)"
    users ||--o{ loans : "lập phiếu (librarian_id)"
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
        TEXT member_code UK
        TEXT full_name
        TEXT email UK
        TEXT password_hash
        TEXT role
        TEXT phone
        TEXT status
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
        INTEGER librarian_id FK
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
        INTEGER held_copy_id FK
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
```

---

## 4.3. Chuẩn hóa 3NF & 3 Quyết định Thiết kế Quan trọng

1. **Loại bỏ `fines.reader_id` để đạt chuẩn 3NF nghiêm ngặt:**
   - Trước đây bảng `fines` có cả `loan_id` và `reader_id`, nhưng `loan_id -> loans.reader_id` là phụ thuộc bắc cầu (transitive dependency), dễ gây bất thường cập nhật nếu lưu dư thừa.
   - Bảng `fines` nay chỉ giữ `loan_id` (`UNIQUE`, quan hệ `1 - 0..1`), còn `reader_id`, `reader_name`, `reader_code` được suy xuất chuẩn xác qua phép `JOIN loans` và `JOIN users`.
2. **Trạng thái quá hạn là thuộc tính suy diễn, không lưu cứng `OVERDUE`:**
   - Cột `loans.status` chỉ có 2 giá trị hợp lệ `('ACTIVE', 'RETURNED')`. Một phiếu bị quá hạn khi và chỉ khi `status = 'ACTIVE' AND due_date < today` — tránh tình trạng dữ liệu cũ bị stale nếu không có cronjob chạy lúc nửa đêm.
3. **Tách rạch ròi `book_copies.condition` và `book_copies.status`:**
   - `condition` chỉ mô tả tình trạng vật lý (`NEW`, `GOOD`, `FAIR`, `DAMAGED`).
   - `status` mô tả trạng thái lưu thông (`AVAILABLE`, `BORROWED`, `RESERVED`, `LOST`). Khi báo mất sách, chỉ `status` chuyển sang `'LOST'`, giữ nguyên lịch sử tình trạng vật lý trước đó và không trùng lặp ngữ nghĩa giữa hai cột.

---

## 4.4. Từ điển Dữ liệu (Data Dictionary — 8 Bảng)
1. **`users`**: Lưu bạn đọc, thủ thư, quản trị viên. Ràng buộc `member_code UNIQUE`, `email UNIQUE`, `role IN ('READER','LIBRARIAN','ADMIN')`, `status IN ('ACTIVE','LOCKED')`.
2. **`categories`**: Danh mục 6 thể loại sách CNTT & kỹ năng (`code UNIQUE`, `name UNIQUE`).
3. **`books`**: Thông tin thư mục đầu sách (`isbn UNIQUE`, `publish_year` từ 1900–2100, `category_id` FK).
4. **`book_copies`**: Bản sao vật lý (`barcode UNIQUE`, `condition` ∈ `NEW/GOOD/FAIR/DAMAGED`, `status` ∈ `AVAILABLE/BORROWED/RESERVED/LOST`, `book_id` FK `ON DELETE CASCADE`).
5. **`loans`**: Phiếu mượn (`loan_code UNIQUE` dạng `PM-YYYY-NNNN`, `reader_id`, `copy_id`, `librarian_id` FK `ON DELETE RESTRICT`, `renew_count` `CHECK (0..2)`, `status` ∈ `ACTIVE/RETURNED`).
6. **`reservations`**: Đặt trước đầu sách (`reader_id`, `book_id` FK, `held_copy_id` FK `NULL` trỏ tới `book_copies(id) ON DELETE SET NULL`, `status` ∈ `PENDING/READY/FULFILLED/CANCELLED/EXPIRED`), kèm index `idx_reservations_status_expires` phục vụ quét hết hạn nhanh.
7. **`fines`**: Phí phạt quá hạn/mất sách (`loan_id` FK `UNIQUE`, `days_late >= 0`, `amount >= 0`, `status` ∈ `UNPAID/PAID/WAIVED`).
8. **`audit_logs`**: Nhật ký kiểm toán thao tác nghiệp vụ (`actor_id` FK, `action`, `entity_type`, `entity_id`, `detail`).

File định nghĩa SQL đầy đủ nằm tại [database/schema.sql](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/database/schema.sql).
