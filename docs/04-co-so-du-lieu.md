# Phần 4: Kiến trúc Hệ thống & Cơ sở dữ liệu (Chương 6)

## 4.1. Kiến trúc 4 tầng & Nguyên lý Thiết kế (Parnas)

```mermaid
flowchart TB
    Client["Tầng Giao diện (React SPA)<br/>src/client/pages/*"] -->|"HTTP/JSON + JWT"| Routes["Tầng Trình bày / API Routes (Express + Zod)<br/>src/server/routes/*"]
    Routes --> Services["Tầng Nghiệp vụ (Services & Domain Logic)<br/>src/server/services/* & src/server/domain/*"]
    Services -->|"Chỉ gọi qua Interface<br/>(IUserRepository, ILoanRepository...)"| Repos["Tầng Truy cập Dữ liệu (SQLite Repositories)<br/>src/server/repositories/sqlite/*"]
    Repos --> DB[("SQLite 3NF Database<br/>database/qlthuvien.db")]
```

### Trả lời câu hỏi thiết kế Chương 5–6: *"Nếu đổi hệ quản trị CSDL từ SQLite sang SQL Server/PostgreSQL thì phải sửa ở đâu?"*
- Nhờ áp dụng **nguyên lý che giấu thông tin (Parnas)** và đảo ngược phụ thuộc qua `src/server/repositories/interfaces.ts`:
  - Toàn bộ tầng **Domain** (`fineCalculator.ts`, `loanPolicy.ts`), **Services** (`loanService.ts`...) và **Routes/React UI** hoàn toàn **không phụ thuộc câu lệnh SQLite**.
  - Khi chuyển sang SQL Server hoặc PostgreSQL, nhóm **chỉ cần viết lại các lớp cài đặt trong `src/server/repositories/sqlserver/`** thực thi đúng các interface sẵn có; toàn bộ nghiệp vụ và bộ Unit Test dùng Mock Repository không cần sửa đổi.

---

## 4.2. Sơ đồ Thực thể Liên kết (ERD — 8 Bảng Chuẩn hóa 3NF)

```mermaid
erDiagram
    users ||--o{ loans : "mượn (reader_id)"
    users ||--o{ loans : "lập phiếu (librarian_id)"
    users ||--o{ reservations : "đặt trước"
    users ||--o{ fines : "chịu phạt"
    users ||--o{ audit_logs : "thực hiện"
    categories ||--o{ books : "phân loại"
    books ||--o{ book_copies : "có bản sao"
    books ||--o{ reservations : "được đặt trước"
    book_copies ||--o{ loans : "được mượn"
    loans ||--o| fines : "phát sinh phạt"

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
        TEXT reserved_at
        TEXT expires_at
        TEXT status
    }
    fines {
        INTEGER id PK
        INTEGER loan_id FK_UK
        INTEGER reader_id FK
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

## 4.3. Chuẩn hóa 3NF & Từ điển Dữ liệu (Data Dictionary)

### Vì sao thiết kế đạt chuẩn 3NF?
1. **1NF:** Mọi cột đều mang giá trị nguyên tử, không có cột đa trị (không lưu danh sách mã vạch hay danh sách thể loại trong một chuỗi).
2. **2NF:** Mỗi bảng có khóa chính đơn `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`), mọi thuộc tính không khóa phụ thuộc hàm đầy đủ vào khóa chính.
3. **3NF:** Không có phụ thuộc bắc cầu:
   - Tách **`categories`** khỏi `books` để tránh lặp lại tên/mô tả thể loại.
   - Tách **`books` (Đầu sách thư mục)** và **`book_copies` (Bản sao vật lý)** để theo dõi chính xác tình trạng hỏng/mất/mượn của từng cuốn sách có mã vạch riêng (`TLU-BK-001`), thay vì dùng một cột `quantity` dễ sai lệch đồng bộ.
   - Tách **`fines`** khỏi `loans` (quan hệ `1 - 0..1` qua `loan_id UNIQUE`) để quản lý độc lập trạng thái thanh toán (`UNPAID`, `PAID`, `WAIVED`) và ngày thu phí.

### Chi tiết các bảng & Ràng buộc toàn vẹn
1. **`users`**: Lưu bạn đọc, thủ thư, quản trị viên. Ràng buộc `member_code UNIQUE`, `email UNIQUE`, `role IN ('READER','LIBRARIAN','ADMIN')`, `status IN ('ACTIVE','LOCKED')`.
2. **`categories`**: Danh mục 6 thể loại sách CNTT & kỹ năng (`code UNIQUE`, `name UNIQUE`).
3. **`books`**: Thông tin thư mục đầu sách (`isbn UNIQUE`, `publish_year` từ 1900–2100, `category_id` FK).
4. **`book_copies`**: Bản sao vật lý (`barcode UNIQUE`, `condition` ∈ `NEW/GOOD/FAIR/DAMAGED/LOST`, `status` ∈ `AVAILABLE/BORROWED/RESERVED/LOST`, `book_id` FK `ON DELETE CASCADE`).
5. **`loans`**: Phiếu mượn (`loan_code UNIQUE`, `reader_id`, `copy_id`, `librarian_id` FK `ON DELETE RESTRICT`, `renew_count` `CHECK (0..2)`, `status` ∈ `ACTIVE/RETURNED/OVERDUE`).
6. **`reservations`**: Đặt trước đầu sách (`reader_id`, `book_id` FK, `status` ∈ `PENDING/READY/FULFILLED/CANCELLED/EXPIRED`).
7. **`fines`**: Phí phạt quá hạn/mất sách (`loan_id` FK `UNIQUE`, `reader_id` FK, `days_late >= 0`, `amount >= 0`, `status` ∈ `UNPAID/PAID/WAIVED`).
8. **`audit_logs`**: Nhật ký kiểm toán thao tác nghiệp vụ (`actor_id` FK, `action`, `entity_type`, `entity_id`, `detail`).

File định nghĩa SQL đầy đủ nằm tại [database/schema.sql](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/database/schema.sql).
