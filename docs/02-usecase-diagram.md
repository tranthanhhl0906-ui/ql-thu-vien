# Phần 2: Sơ đồ Use Case & Đặc tả Use Case (Chương 5)

## 2.1. Danh sách Tác nhân (Actors)
1. **Bạn đọc (`READER`):** Sinh viên/giảng viên có thẻ thư viện; đăng nhập để tra cứu sách, đặt trước sách khi hết bản sao, xem phiếu mượn & phí phạt cá nhân, và gia hạn phiếu mượn trực tuyến.
2. **Thủ thư (`LIBRARIAN`):** Nhân viên nghiệp vụ thực hiện tra cứu sách, lập phiếu mượn, trả sách, thu/miễn phí phạt, gia hạn hộ tại quầy, quản lý đầu sách/bản sao, xem Dashboard thống kê và xem danh sách bạn đọc (chỉ xem).
3. **Quản trị viên (`ADMIN`):** Kế thừa toàn bộ quyền của Thủ thư (`Admin --|> Librarian`) và có quyền độc quyền **UC-10: Quản lý tài khoản & Khóa/Mở khóa tài khoản**.

---

## 2.2. Danh mục 13 Use Case chuẩn (UC-00 đến UC-12)
| Mã | Tên Use Case | Tác nhân |
|---|---|---|
| **UC-00** | Đăng nhập | Tất cả |
| **UC-01** | Tra cứu sách & Xem bản sao | Bạn đọc, Thủ thư |
| **UC-02** | Đặt trước sách | Bạn đọc |
| **UC-03** | Gia hạn phiếu mượn trực tuyến | Bạn đọc (chính), Thủ thư (hộ tại quầy) |
| **UC-04** | Xem phiếu mượn & Phí phạt cá nhân | Bạn đọc |
| **UC-05** | Lập phiếu mượn sách | Thủ thư |
| **UC-06** | Trả sách | Thủ thư |
| **UC-07** | Thu / Miễn phí phạt | Thủ thư |
| **UC-08** | Quản lý đầu sách & Bản sao | Thủ thư |
| **UC-09** | Xem Dashboard thống kê | Thủ thư (Admin kế thừa) |
| **UC-10** | Quản lý tài khoản & Khóa/Mở khóa | Quản trị viên |
| **UC-11** | Kiểm tra điều kiện mượn | *(Use case con được UC-05 bao gồm)* |
| **UC-12** | Tính phí phạt quá hạn | *(Use case con được UC-06 bao gồm)* |

### Giải thích quan hệ `<<include>>` và `<<extend>>`
- **Không dùng `<<include>>` cho Đăng nhập (`UC-00`):** Trong chuẩn UML, đăng nhập là **tiền điều kiện** (Precondition) để vào hệ thống chứ không phải một bước nghiệp vụ con nằm trong luồng lập phiếu mượn.
- **`UC-05 <<include>> UC-11`:** Mọi lượt lập phiếu mượn sách bắt buộc phải thực thi kiểm tra điều kiện mượn (trạng thái thẻ, số sách < 5, không nợ phạt, không quá hạn, trạng thái bản sao).
- **`UC-06 <<include>> UC-12`:** Mọi lượt trả sách bắt buộc chạy bước tính phí phạt quá hạn (tịnh tiến ngày lễ & Chủ nhật, tính tiền theo bậc).
- **`UC-07 <<extend>> UC-06`:** Thu/miễn phí phạt là hành vi mở rộng có điều kiện tại điểm mở rộng *"Phát sinh phí phạt"* khi trả sách quá hạn hoặc mất sách (không phải lượt trả nào cũng có phí phạt).

---

## 2.3. Sơ đồ Use Case Tổng quát

### Biểu đồ Mermaid
```mermaid
flowchart LR
    Reader(["👤 Bạn đọc"])
    Librarian(["👩‍💼 Thủ thư"])
    Admin(["🛡️ Quản trị viên"])

    Admin -->|Kế thừa| Librarian

    subgraph QLThuVien ["Hệ thống QLThuVien"]
        UC00["UC-00: Đăng nhập"]
        UC01["UC-01: Tra cứu sách & Xem bản sao"]
        UC02["UC-02: Đặt trước sách"]
        UC03["UC-03: Gia hạn phiếu mượn trực tuyến"]
        UC04["UC-04: Xem phiếu mượn & Phí phạt cá nhân"]
        UC05["UC-05: Lập phiếu mượn sách"]
        UC06["UC-06: Trả sách"]
        UC07["UC-07: Thu / Miễn phí phạt"]
        UC08["UC-08: Quản lý đầu sách & Bản sao"]
        UC09["UC-09: Xem Dashboard thống kê"]
        UC10["UC-10: Quản lý tài khoản & Khóa/Mở khóa"]
        UC11["UC-11: Kiểm tra điều kiện mượn"]
        UC12["UC-12: Tính phí phạt quá hạn"]
    end

    Reader --> UC00
    Reader --> UC01
    Reader --> UC02
    Reader --> UC03
    Reader --> UC04

    Librarian --> UC00
    Librarian --> UC01
    Librarian --> UC03
    Librarian --> UC05
    Librarian --> UC06
    Librarian --> UC07
    Librarian --> UC08
    Librarian --> UC09

    Admin --> UC10

    UC05 -. "&lt;&lt;include&gt;&gt;" .-> UC11
    UC06 -. "&lt;&lt;include&gt;&gt;" .-> UC12
    UC07 -. "&lt;&lt;extend&gt;&gt;\n(Phát sinh phí phạt)" .-> UC06
```

### Mã nguồn PlantUML chuẩn UML
Tệp nguồn độc lập: [docs/diagrams/usecase.puml](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams/usecase.puml)

```plantuml
@startuml
left to right direction
actor "Bạn đọc" as Reader
actor "Thủ thư" as Librarian
actor "Quản trị viên" as Admin

Admin --|> Librarian

rectangle "Hệ thống QLThuVien" {
  usecase "UC-00: Đăng nhập" as UC00
  usecase "UC-01: Tra cứu sách & Xem bản sao" as UC01
  usecase "UC-02: Đặt trước sách" as UC02
  usecase "UC-03: Gia hạn phiếu mượn trực tuyến" as UC03
  usecase "UC-04: Xem phiếu mượn & Phí phạt cá nhân" as UC04
  usecase "UC-05: Lập phiếu mượn sách" as UC05
  usecase "UC-06: Trả sách" as UC06
  usecase "UC-07: Thu / Miễn phí phạt" as UC07
  usecase "UC-08: Quản lý đầu sách & Bản sao" as UC08
  usecase "UC-09: Xem Dashboard thống kê" as UC09
  usecase "UC-10: Quản lý tài khoản & Khóa/Mở khóa" as UC10
  usecase "UC-11: Kiểm tra điều kiện mượn" as UC11
  usecase "UC-12: Tính phí phạt quá hạn" as UC12
}

Reader --> UC00
Reader --> UC01
Reader --> UC02
Reader --> UC03
Reader --> UC04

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

### Đặc tả 1: UC-05 — Lập phiếu mượn sách
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-05: Lập phiếu mượn sách (`issueLoan`) |
| **Tác nhân chính** | Thủ thư (`LIBRARIAN` hoặc `ADMIN` kế thừa) |
| **Tiền điều kiện** | Thủ thư đã đăng nhập (`UC-00`); tài khoản bạn đọc và bản sao vật lý tồn tại trong kho. |
| **Luồng sự kiện chính** | 1. Thủ thư mở biểu mẫu "Lập phiếu mượn", chọn bạn đọc và mã vạch bản sao.<br>2. Hệ thống mở transaction và thực hiện **UC-11 (Kiểm tra điều kiện mượn)** qua `canBorrowBook()`: thẻ `ACTIVE`, đang mượn `< 5`, không quá hạn, không còn phí phạt chưa đóng, bản sao `AVAILABLE` (hoặc `RESERVED` cho đúng phiếu `READY` của bạn đọc đó).<br>3. Hệ thống sinh mã phiếu tuần tự `PM-YYYY-NNNN`, tính hạn trả mặc định = ngày mượn + 14 ngày.<br>4. Lưu `loans` (`status = 'ACTIVE'`), cập nhật `book_copies.status = 'BORROWED'`. Nếu bạn đọc có phiếu đặt trước `READY`, đánh dấu `FULFILLED` (nếu mượn bản `AVAILABLE` khác, giải phóng/chuyển bản từng giữ cho người kế tiếp).<br>5. Ghi `audit_logs`, commit transaction và hiển thị mã phiếu mới. |
| **Luồng thay thế / Ngoại lệ** | - **2a.** Vi phạm điều kiện ở `UC-11` → Rollback, trả HTTP 400 kèm lý do cụ thể.<br>- **2b.** Bản sao đang `BORROWED`, `LOST` hoặc `RESERVED` cho bạn đọc khác → Từ chối cho mượn. |
| **Hậu điều kiện** | Phiếu mượn mới được lưu nguyên tử; bản sao chuyển sang `BORROWED`. |

---

### Đặc tả 2: UC-06 — Trả sách
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-06: Trả sách (`previewReturn` / `returnLoan`) |
| **Tác nhân chính** | Thủ thư (`LIBRARIAN` hoặc `ADMIN` kế thừa) |
| **Tiền điều kiện** | Thủ thư đã đăng nhập (`UC-00`); phiếu mượn tồn tại ở trạng thái `ACTIVE`. |
| **Luồng sự kiện chính** | 1. Thủ thư chọn nút "Trả sách" trên phiếu mượn đang hoạt động.<br>2. Hệ thống thực hiện **UC-12 (Tính phí phạt quá hạn)** qua `calculateLateFine()`: tự động tịnh tiến hạn trả nếu rơi vào Chủ nhật hoặc ngày lễ (`01/01, 30/04, 01/05, 02/09`), tính `daysLate` và mức phạt lũy tiến (5k/10k/15k mỗi ngày, trần 200.000đ).<br>3. Thủ thư kiểm tra tình trạng vật lý (`NEW/GOOD/FAIR/DAMAGED`) hoặc chọn báo mất sách (`lost = true`), rồi xác nhận.<br>4. Trong 1 transaction duy nhất: cập nhật `loans.status = 'RETURNED'` và `returned_at`; nếu tổng tiền phạt > 0, tạo bản ghi `fines` (`UNPAID` — điểm mở rộng cho **UC-07 Thu/Miễn phí phạt**).<br>5. Nếu không mất sách, gọi `releaseOrPromoteCopy()`: nếu có người đặt trước `PENDING` cũ nhất → đặt bản sao `RESERVED`, cập nhật phiếu đặt trước thành `READY` kèm `held_copy_id` và giữ chỗ 3 ngày; ngược lại trả bản sao về `AVAILABLE`.<br>6. Ghi `audit_logs` và commit transaction. |
| **Luồng thay thế / Ngoại lệ** | - **3a.** Chọn báo mất sách (`lost = true`) → Cộng thêm 150.000đ bồi thường vào bảng `fines` và chuyển `book_copies.status = 'LOST'` (giữ nguyên `condition`).<br>- **1a.** Phiếu đã trả trước đó → Trả lỗi HTTP 400. |
| **Hậu điều kiện** | Phiếu mượn đóng lại (`RETURNED`); bản sao được giải phóng/giữ chỗ hoặc đánh dấu `LOST`; phí phạt (nếu có) được tạo. |

---

### Đặc tả 3: UC-03 — Gia hạn phiếu mượn trực tuyến
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-03: Gia hạn phiếu mượn trực tuyến (`renewLoan`) |
| **Tác nhân chính** | Bạn đọc (`READER` tự thao tác cho phiếu của mình) hoặc Thủ thư (gia hạn hộ tại quầy) |
| **Tiền điều kiện** | Người dùng đã đăng nhập (`UC-00`); phiếu mượn đang ở trạng thái `ACTIVE`. |
| **Luồng sự kiện chính** | 1. Người dùng vào mục "Mượn / Trả & Gia hạn" và bấm nút "Gia hạn" tại phiếu cần kéo dài thời hạn.<br>2. Hệ thống kiểm tra quyền sở hữu (Bạn đọc chỉ gia hạn được phiếu của chính mình) và gọi `canRenewLoan()`: phiếu đang `ACTIVE`, `today <= due_date`, `renew_count < 2`, và đầu sách không có phiếu đặt trước `PENDING`/`READY`.<br>3. Trong 1 transaction: cộng thêm 7 ngày vào `due_date`, tăng `renew_count` lên 1, ghi `audit_logs`.<br>4. Trả về hạn trả mới. |
| **Luồng thay thế / Ngoại lệ** | - **2a.** Đã gia hạn đủ 2 lần (`renew_count = 2`) → Chặn và báo giới hạn tối đa 2 lần.<br>- **2b.** Phiếu đã quá hạn (`today > due_date`) → Chặn và yêu cầu trả sách tại quầy.<br>- **2c.** Đầu sách đang có người đặt trước → Chặn gia hạn để nhường lượt cho hàng đợi.<br>- **2d.** Bạn đọc gửi yêu cầu gia hạn hộ phiếu người khác → Trả HTTP 403 Forbidden. |
| **Hậu điều kiện** | `due_date` tăng thêm 7 ngày; `renew_count` tăng thêm 1. |

---

### Đặc tả 4: UC-02 — Đặt trước sách
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | UC-02: Đặt trước sách (`createReservation` / `cancelReservation` / `expireStaleReservations`) |
| **Tác nhân chính** | Bạn đọc (`READER`) |
| **Tiền điều kiện** | Bạn đọc đã đăng nhập (`UC-00`); đầu sách tồn tại trong danh mục. |
| **Luồng sự kiện chính** | 1. Bạn đọc tra cứu đầu sách (`UC-01`), thấy số bản sẵn sàng trên kệ = 0 và bấm **Đặt trước**.<br>2. Hệ thống kiểm tra qua `canReserveBook()`: `available_copies = 0`, bạn đọc chưa đang mượn hoặc đặt trước đầu sách này, và số lượt đặt trước đang hoạt động `< 3`.<br>3. Trong 1 transaction: tạo phiếu `reservations` với `status = 'PENDING'`, hạn hiệu lực **30 ngày** (`expires_at = today + 30`), ghi `audit_logs`.<br>4. Khi một bản sao được trả về (`UC-06`), hệ thống tự động chọn phiếu `PENDING` cũ nhất chuyển sang `READY`, gắn `held_copy_id` và giữ chỗ **3 ngày** (`expires_at = returnDate + 3`). |
| **Luồng thay thế / Ngoại lệ** | - **2a.** Sách vẫn còn bản sẵn sàng trên kệ / vượt 3 lượt / trùng sách đang mượn → Từ chối HTTP 400.<br>- **Hết hạn tự động (Lazy Expiration):** Khi quá 30 ngày (`PENDING`) hoặc quá 3 ngày giữ chỗ (`READY`) mà bạn đọc không đến nhận, hệ thống tự động chuyển phiếu sang `EXPIRED`; với phiếu `READY` quá hạn, bản sao được chuyển ngay cho người `PENDING` kế tiếp (nếu có) hoặc giải phóng về `AVAILABLE`.<br>- **Hủy phiếu `READY`:** Nếu bạn đọc hủy phiếu đang giữ chỗ `READY`, bản sao cũng được chuyển cho người `PENDING` kế tiếp thay vì trả về `AVAILABLE` ngay. |
| **Hậu điều kiện** | Yêu cầu đặt trước được ghi nhận vào hàng đợi theo thứ tự FIFO hoặc tự động điều phối khi hủy/hết hạn. |
