# Phần 2: Sơ đồ Use Case & Đặc tả Use Case (Chương 5)

## 2.1. Danh sách 4 Tác nhân & Phân quyền RBAC (32 Quyền)
1. **Khách (`Guest` — chưa đăng nhập):** Xem Trang chủ OPAC công khai (`GET /api/books/public-highlights`), tra cứu **130 đầu sách / 10 thể loại / 350 bản sao**, xem ảnh bìa và chi tiết từng bản sao vật lý (`UC-01`), tự đăng ký tài khoản bạn đọc qua `POST /api/auth/register` để nhận mã thẻ `BD-NNNN` (`UC-00`). Bị chặn (`401`) khi mượn/đặt trước.
2. **Bạn đọc (`READER` — 7 quyền RBAC):** Sinh viên/giảng viên có thẻ thư viện; đăng nhập bằng `username`, `email` hoặc `member_code` (`UC-00`), tra cứu sách (`UC-01`), đặt trước sách khi hết bản sao (`UC-02`), gửi yêu cầu mượn sách online (`UC-05` bước khởi tạo), gia hạn phiếu mượn trực tuyến (`UC-03`), xem phiếu mượn, phí phạt cá nhân, thông báo nhắc hạn & cập nhật hồ sơ/đổi mật khẩu (`UC-04`).
3. **Thủ thư (`LIBRARIAN` — 24 quyền RBAC):** Kế thừa toàn bộ 7 quyền Bạn đọc và thêm 17 quyền nghiệp vụ: biên mục đầu sách/ảnh bìa/giá bìa & thanh lý bản sao (`UC-08`), duyệt/từ chối yêu cầu mượn online & lập phiếu mượn qua Quầy Quét Mã Nhanh (`UC-05`), nhận trả sách & ghi nhận hư hỏng/mất sách theo `% giá bìa` (`UC-06`), gia hạn hộ tại quầy (`UC-03`), thu/miễn phí phạt & in biên lai (`UC-07`), xem danh sách bạn đọc & gia hạn thẻ định kỳ `+1` năm, xem Dashboard KPI tổng hợp & xuất CSV (`UC-09`).
4. **Quản trị viên (`ADMIN` — 32 quyền RBAC):** Kế thừa toàn bộ quyền Thủ thư (`Admin --|> Librarian`) và có **8 quyền độc quyền**: xóa đầu sách chưa phát sinh giao dịch (`BOOK_DELETE`), quản trị 320 tài khoản (tạo mới, chỉnh sửa, đổi vai trò có hiệu lực ngay trên JWT, khóa/mở khóa, đặt lại mật khẩu — `UC-10`), cấu hình quy định chung động (`system_settings`) và sao lưu toàn bộ CSDL ra JSON (`SYSTEM_SETTINGS_MANAGE`, `SYSTEM_BACKUP`).

---

## 2.2. Danh mục 13 Use Case chuẩn (UC-00 đến UC-12)
| Mã | Tên Use Case | Tác nhân |
|---|---|---|
| **UC-00** | Đăng nhập & Đăng ký tài khoản Bạn đọc | Khách (Đăng ký/ĐN), Bạn đọc, Thủ thư (Admin kế thừa) |
| **UC-01** | Tra cứu sách, Xem ảnh bìa & Bản sao | Khách (OPAC), Bạn đọc, Thủ thư |
| **UC-02** | Đặt trước sách & Điều phối hàng đợi FIFO | Bạn đọc (chính), Thủ thư (hủy/điều phối) |
| **UC-03** | Gia hạn phiếu mượn trực tuyến | Bạn đọc (chính), Thủ thư (hộ tại quầy) |
| **UC-04** | Xem phiếu mượn, Phí phạt, Thông báo & Hồ sơ cá nhân | Bạn đọc |
| **UC-05** | Lập phiếu mượn sách (Duyệt Online & Quầy Quét Mã Nhanh) | Bạn đọc (gửi yêu cầu Online), Thủ thư (duyệt & cấp phiếu) |
| **UC-06** | Trả sách & Ghi nhận hư hỏng/mất | Thủ thư |
| **UC-07** | Thu / Miễn phí phạt & In biên lai | Thủ thư |
| **UC-08** | Quản lý đầu sách, Ảnh bìa, Giá bìa & Thanh lý bản sao | Thủ thư, Quản trị viên (`BOOK_DELETE`) |
| **UC-09** | Xem Dashboard, Xuất CSV & Cấu hình / Sao lưu | Thủ thư (`UC-09`), Quản trị viên (Cấu hình & Sao lưu) |
| **UC-10** | Quản lý tài khoản, Phân quyền, Khóa/Mở khóa & Gia hạn thẻ | Quản trị viên (độc quyền tài khoản), Thủ thư (gia hạn thẻ) |
| **UC-11** | Kiểm tra điều kiện mượn & Thời hạn thẻ | *(Use case con được UC-05 bao gồm)* |
| **UC-12** | Tính phí phạt quá hạn & Đền bù `% giá bìa` | *(Use case con được UC-06 bao gồm)* |

### Giải thích quan hệ `<<include>>` và `<<extend>>`
- **Không dùng `<<include>>` cho Đăng nhập (`UC-00`):** Trong chuẩn UML, đăng nhập là **tiền điều kiện** (Precondition) để xác thực vào hệ thống chứ không phải một bước nghiệp vụ con nằm bên trong luồng lập phiếu mượn.
- **`UC-05 <<include>> UC-11`:** Mọi lượt yêu cầu mượn online, duyệt phiếu hay quét mã nhanh đều bắt buộc kiểm tra điều kiện mượn (`status = ACTIVE`, `card_expires_at >= today`, đang mượn `< max_active_loans`, không nợ phạt, không quá hạn, trạng thái bản sao).
- **`UC-06 <<include>> UC-12`:** Mọi lượt trả sách bắt buộc chạy bước tính phí phạt quá hạn (tịnh tiến ngày lễ & Chủ nhật, lũy tiến theo bậc hoặc tính bồi thường `% giá bìa`).
- **`UC-07 <<extend>> UC-06`:** Thu/miễn phí phạt và in biên lai là hành vi mở rộng có điều kiện tại điểm mở rộng *"Phát sinh phí phạt"* khi trả sách quá hạn, hư hỏng hoặc mất sách.

---

## 2.3. Sơ đồ Use Case Tổng quát

### Biểu đồ Mermaid
```mermaid
flowchart LR
    Guest(["👤 Khách\n(Chưa đăng nhập)"])
    Reader(["🎓 Bạn đọc"])
    Librarian(["👩‍💼 Thủ thư"])
    Admin(["🛡️ Quản trị viên"])

    Admin -->|Kế thừa| Librarian

    subgraph QLThuVien ["Hệ thống QLThuVien (v1.3.0)"]
        UC00["UC-00: Đăng nhập & Đăng ký Bạn đọc"]
        UC01["UC-01: Tra cứu OPAC, Ảnh bìa & Bản sao"]
        UC02["UC-02: Đặt trước sách & Hàng đợi"]
        UC03["UC-03: Gia hạn phiếu mượn trực tuyến"]
        UC04["UC-04: Xem phiếu, Phí phạt & Thông báo"]
        UC05["UC-05: Lập phiếu mượn (Online / Tại quầy)"]
        UC06["UC-06: Trả sách"]
        UC07["UC-07: Thu / Miễn phí phạt & Biên lai"]
        UC08["UC-08: Quản lý đầu sách, Bìa & Bản sao"]
        UC09["UC-09: Dashboard, Báo cáo & Cấu hình"]
        UC10["UC-10: Quản lý tài khoản & Thẻ độc giả"]
        UC11["UC-11: Kiểm tra ĐK mượn & Hạn thẻ"]
        UC12["UC-12: Tính phạt quá hạn & % Giá bìa"]
    end

    Guest --> UC00
    Guest --> UC01

    Reader --> UC00
    Reader --> UC01
    Reader --> UC02
    Reader --> UC03
    Reader --> UC04
    Reader --> UC05

    Librarian --> UC00
    Librarian --> UC01
    Librarian --> UC03
    Librarian --> UC05
    Librarian --> UC06
    Librarian --> UC07
    Librarian --> UC08
    Librarian --> UC09

    Admin --> UC10

    UC05 -. "<<include>>" .-> UC11
    UC06 -. "<<include>>" .-> UC12
    UC07 -. "<<extend>>\n(Phát sinh phí phạt)" .-> UC06
```

### Mã nguồn PlantUML chuẩn UML
Tệp nguồn độc lập: [docs/diagrams/usecase.puml](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams/usecase.puml)

```plantuml
@startuml
left to right direction
actor "Khách" as Guest
actor "Bạn đọc" as Reader
actor "Thủ thư" as Librarian
actor "Quản trị viên" as Admin

Admin --|> Librarian

rectangle "Hệ thống QLThuVien" {
  usecase "UC-00: Đăng nhập & Đăng ký Bạn đọc" as UC00
  usecase "UC-01: Tra cứu OPAC, Ảnh bìa & Bản sao" as UC01
  usecase "UC-02: Đặt trước sách" as UC02
  usecase "UC-03: Gia hạn phiếu mượn trực tuyến" as UC03
  usecase "UC-04: Xem phiếu mượn, Phí phạt & Hồ sơ" as UC04
  usecase "UC-05: Lập phiếu mượn (Online / Tại quầy)" as UC05
  usecase "UC-06: Trả sách" as UC06
  usecase "UC-07: Thu / Miễn phí phạt & Biên lai" as UC07
  usecase "UC-08: Quản lý đầu sách, Bìa & Bản sao" as UC08
  usecase "UC-09: Dashboard, Báo cáo & Cấu hình" as UC09
  usecase "UC-10: Quản lý tài khoản & Thẻ độc giả" as UC10
  usecase "UC-11: Kiểm tra điều kiện mượn & Hạn thẻ" as UC11
  usecase "UC-12: Tính phí phạt quá hạn & % Giá bìa" as UC12
}

Guest --> UC00
Guest --> UC01

Reader --> UC00
Reader --> UC01
Reader --> UC02
Reader --> UC03
Reader --> UC04
Reader --> UC05

Librarian --> UC00
Librarian --> UC01
Librarian --> UC03
Librarian --> UC05
Librarian --> UC06
Librarian --> UC07
Librarian --> UC08
Librarian --> UC09

Admin --> UC10

UC05 ..> UC11 : <<include>>
UC06 ..> UC12 : <<include>>
UC07 ..> UC06 : <<extend>>\n(Phát sinh phí phạt)
@enduml
```

---

## 2.4. Đặc tả Chi tiết 4 Use Case Trọng tâm (Theo mẫu Bảng 5.1)

### Đặc tả 1: UC-05 — Lập phiếu mượn sách (Online 4 bước & Tại quầy / Quét mã nhanh)
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-05: Lập phiếu mượn sách (`requestOnlineLoan` / `approveOnlineLoan` / `issueLoan` / `quickIssue`) |
| **Tác nhân chính** | Bạn đọc (`READER` gửi yêu cầu online) và Thủ thư (`LIBRARIAN` duyệt hoặc lập phiếu/quét mã tại quầy) |
| **Tiền điều kiện** | Người dùng đã đăng nhập (`UC-00`); tài khoản bạn đọc và đầu sách tồn tại. |
| **Luồng sự kiện chính** | **Cách A (Mượn tại quầy / Quét mã nhanh):**<br>1. Thủ thư chọn bạn đọc và mã vạch bản sao (hoặc nhập mã thẻ + barcode tại **Quầy Quét Mã Nhanh** `POST /api/loans/quick-issue`).<br>2. Hệ thống mở transaction và chạy **UC-11 (`canBorrowBook`)**: thẻ `ACTIVE`, hạn thẻ `card_expires_at >= today`, đang mượn `< max_active_loans` (5), 0 quá hạn, 0 nợ phạt, bản sao `AVAILABLE` (hoặc `RESERVED` cho đúng phiếu `READY`).<br>3. Sinh mã tuần tự `PM-YYYY-NNNN`, tính hạn trả = `+ default_loan_days` (14 ngày), lưu `loans` (`ACTIVE`), cập nhật `book_copies` → `BORROWED`, khớp đặt trước `READY` → `FULFILLED`, ghi `audit_logs`.<br>**Cách B (Mượn Online 4 bước):**<br>1. Bạn đọc bấm **Yêu cầu mượn** trên `BooksPage` (`POST /api/loans/request`) → hệ thống kiểm tra `UC-11`, giữ tạm 1 bản `AVAILABLE` sang `RESERVED` và tạo phiếu `REQUESTED`.<br>2. Thủ thư bấm **Duyệt** (`POST /api/loans/:id/approve`) → chuyển phiếu sang `ACTIVE`, bản sao sang `BORROWED` và tính hạn trả +14 ngày từ thời điểm duyệt. |
| **Luồng thay thế / Ngoại lệ** | - **2a.** Vi phạm điều kiện `UC-11` (thẻ hết hạn `card_expires_at < today`, đủ 5 cuốn, còn nợ phạt hoặc quá hạn) → Rollback, HTTP `400`.<br>- **B2a.** Bạn đọc hủy (`POST /api/loans/:id/cancel-request`) hoặc Thủ thư từ chối (`reject`) → phiếu chuyển `REJECTED`, bản sao giữ tạm hoàn lại `AVAILABLE` (hoặc chuyển cho người đặt trước kế tiếp). |
| **Hậu điều kiện** | Phiếu mượn được lưu nguyên tử (`IUnitOfWork`), tồn kho bản sao chính xác tuyệt đối. |

---

### Đặc tả 2: UC-06 — Trả sách & Đền bù Hư hỏng / Mất sách
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-06: Trả sách (`previewReturn` / `returnLoan` / `scanReturnPreview`) |
| **Tác nhân chính** | Thủ thư (`LIBRARIAN` hoặc `ADMIN` kế thừa) |
| **Tiền điều kiện** | Thủ thư đã đăng nhập (`UC-00`); phiếu mượn tồn tại ở trạng thái `ACTIVE`. |
| **Luồng sự kiện chính** | 1. Thủ thư bấm **Trả sách** trên phiếu mượn hoặc quét mã vạch sách ở Quầy Quét Mã Nhanh (`GET /api/loans/scan-return-preview?code=...`).<br>2. Hệ thống thực hiện **UC-12**: tịnh tiến hạn trả nếu rơi Chủ nhật/ngày lễ VN (`01/01, 30/04, 01/05, 02/09`), tính `daysLate` và tiền phạt lũy tiến (`fine_tier1/2/3_rate`, trần `max_fine_cap = 200.000đ`).<br>3. Thủ thư đánh giá tình trạng vật lý (`NEW/GOOD/FAIR/DAMAGED`), tỷ lệ đền bù `% giá bìa` (nếu hư hỏng nặng) hoặc chọn **Báo mất sách** (`lost = true` → mặc định đền `lost_compensation_pct` = `100%` `cover_price`), rồi xác nhận.<br>4. Trong 1 transaction duy nhất: cập nhật `loans` (`RETURNED`, `returned_at`); nếu tổng tiền phạt > 0, tạo `fines` (`UNPAID` — điểm mở rộng cho **UC-07**).<br>5. Nếu không mất sách, gọi `releaseOrPromoteCopy()`: nếu có phiếu đặt trước `PENDING` cũ nhất → đặt bản sao `RESERVED`, cập nhật phiếu đặt trước `READY` (`held_copy_id`, giữ 3 ngày); ngược lại trả bản sao về `AVAILABLE`.<br>6. Ghi `audit_logs` và commit transaction. |
| **Luồng thay thế / Ngoại lệ** | - **3a.** Mất sách (`lost = true`) → Cộng tiền bồi thường theo `% giá bìa` (`books.cover_price`) vào `fines` và chuyển `book_copies.status = 'LOST'` (không cộng lại vào kho khả dụng).<br>- **1a.** Phiếu đã trả trước đó → HTTP `400`. |
| **Hậu điều kiện** | Phiếu mượn đóng lại (`RETURNED`); tồn kho/hàng đợi cập nhật đồng bộ; phí phạt (nếu có) được tạo. |

---

### Đặc tả 3: UC-03 — Gia hạn phiếu mượn trực tuyến
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-03: Gia hạn phiếu mượn trực tuyến (`renewLoan`) |
| **Tác nhân chính** | Bạn đọc (`READER` tự gia hạn phiếu của mình) hoặc Thủ thư (gia hạn hộ tại quầy) |
| **Tiền điều kiện** | Người dùng đã đăng nhập (`UC-00`); phiếu mượn đang ở trạng thái `ACTIVE`. |
| **Luồng sự kiện chính** | 1. Người dùng vào **Mượn / Trả & Gia hạn** và bấm **Gia hạn**.<br>2. Hệ thống kiểm tra quyền sở hữu và gọi `canRenewLoan()` theo cấu hình động `system_settings`: phiếu đang `ACTIVE`, `today <= due_date`, `renew_count < max_renew_count` (`2`), và đầu sách không có phiếu đặt trước `PENDING`/`READY`.<br>3. Trong 1 transaction: cộng `+ renew_extra_days` (`7`) ngày vào `due_date`, tăng `renew_count += 1`, ghi `audit_logs`.<br>4. Trả về hạn trả mới. |
| **Luồng thay thế / Ngoại lệ** | - **2a.** Đạt giới hạn `2` lần / quá hạn / đầu sách đang có người đặt trước → Từ chối HTTP `400`.<br>- **2b.** Bạn đọc thao tác trên phiếu của người khác → HTTP `403`. |
| **Hậu điều kiện** | `due_date` tăng thêm `+7` ngày; `renew_count` tăng thêm `1`. |

---

### Đặc tả 4: UC-02 — Đặt trước sách & Điều phối Hàng đợi FIFO
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-02: Đặt trước sách (`createReservation` / `cancelReservation` / `expireStaleReservations`) |
| **Tác nhân chính** | Bạn đọc (`READER`), Thủ thư (`LIBRARIAN` hỗ trợ hủy/điều phối) |
| **Tiền điều kiện** | Đã đăng nhập (`UC-00`); đầu sách tồn tại trong danh mục 130 đầu sách. |
| **Luồng sự kiện chính** | 1. Bạn đọc tra cứu (`UC-01`), thấy hết bản sao sẵn sàng (`0/N`) và bấm **Đặt trước**.<br>2. Hệ thống kiểm tra `canReserveBook()`: `available_copies = 0`, chưa đang mượn/yêu cầu/đặt trước đầu sách này, và số lượt đặt trước hiện tại `< 3`.<br>3. Trong 1 transaction: tạo phiếu `PENDING` với hạn chờ `30` ngày (`expires_at = today + 30`), tính thứ tự hàng đợi `queue_position`, ghi `audit_logs`.<br>4. Khi có bản sao trả về (`UC-06`), hệ thống giữ chỗ cho phiếu `PENDING` sớm nhất → `READY` kèm `held_copy_id`, `held_barcode` và `expires_at = + reservation_hold_days` (`3` ngày). |
| **Luồng thay thế / Ngoại lệ** | - **Hết hạn tự động (`Lazy Expiration`):** Quá `30` ngày (`PENDING`) hoặc quá `3` ngày giữ chỗ (`READY`), hệ thống tự chuyển `EXPIRED`; phiếu `READY` quá hạn tự động chuyển bản sao cho người `PENDING` kế tiếp hoặc trả về `AVAILABLE`.<br>- **Hủy phiếu `READY`:** Khi hủy phiếu đang giữ chỗ, bản sao cũng được chuyển ngay cho người kế tiếp trong hàng đợi. |
| **Hậu điều kiện** | Hàng đợi FIFO được đảm bảo công bằng, không bao giờ giữ chỗ treo vô thời hạn. |
