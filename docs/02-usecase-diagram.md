# Phần 2: Sơ đồ Use Case & Đặc tả Use Case (Chương 5)

## 2.1. Danh sách Tác nhân (Actors)
1. **Bạn đọc (`READER`):** Sinh viên/giảng viên có thẻ thư viện, thực hiện tra cứu sách, đặt trước sách khi hết bản sao, theo dõi và gia hạn phiếu mượn trực tuyến, xem phí phạt cá nhân.
2. **Thủ thư (`LIBRARIAN`):** Nhân viên nghiệp vụ thực hiện lập phiếu mượn, tiếp nhận trả sách và thu phí phạt, quản lý đầu sách/bản sao và xử lý danh sách đặt trước.
3. **Quản trị viên (`ADMIN`):** Kế thừa toàn bộ quyền của Thủ thư, bổ sung quyền quản lý khóa/mở khóa tài khoản người dùng và cấu hình hệ thống.

---

## 2.2. Sơ đồ Use Case Tổng quát

### Biểu đồ Mermaid
```mermaid
flowchart LR
    Reader(["👤 Bạn đọc"])
    Librarian(["👩‍💼 Thủ thư"])
    Admin(["🛡️ Quản trị viên"])

    Admin -->|Kế thừa| Librarian

    subgraph QLThuVien ["Hệ thống QLThuVien"]
        UC0["Đăng nhập hệ thống"]
        UC1["Tra cứu & Xem chi tiết bản sao"]
        UC2["Đặt trước sách"]
        UC3["Gia hạn phiếu mượn trực tuyến"]
        UC4["Xem phiếu mượn & Phí phạt cá nhân"]
        UC5["Lập phiếu mượn sách"]
        UC6["Trả sách & Tính phí phạt quá hạn"]
        UC7["Quản lý đầu sách & Bản sao"]
        UC8["Thu / Miễn phí phạt"]
        UC9["Xem Dashboard thống kê"]
        UC10["Quản lý & Khóa/Mở tài khoản"]
    end

    Reader --> UC0
    Reader --> UC1
    Reader --> UC2
    Reader --> UC3
    Reader --> UC4

    Librarian --> UC0
    Librarian --> UC1
    Librarian --> UC5
    Librarian --> UC6
    Librarian --> UC7
    Librarian --> UC8
    Librarian --> UC9

    Admin --> UC10

    UC5 -. "<<include>>" .-> UC0
    UC6 -. "<<include>>" .-> UC8
    UC3 -. "<<extend>>\n(khi chưa quá hạn)" .-> UC4
```

### Mã nguồn PlantUML chuẩn UML (dùng để xuất ảnh nếu cần)
```plantuml
@startuml
left to right direction
actor "Bạn đọc" as Reader
actor "Thủ thư" as Librarian
actor "Quản trị viên" as Admin

Admin --|> Librarian

rectangle "Hệ thống QLThuVien" {
  usecase "UC-00: Đăng nhập" as UC0
  usecase "UC-01: Tra cứu sách & bản sao" as UC1
  usecase "UC-02: Đặt trước sách" as UC2
  usecase "UC-03: Gia hạn trực tuyến" as UC3
  usecase "UC-04: Lập phiếu mượn" as UC4
  usecase "UC-05: Trả sách & Tính phí phạt" as UC5
  usecase "UC-06: Thu / Miễn phí phạt" as UC6
  usecase "UC-07: Quản lý sách & bản sao" as UC7
  usecase "UC-08: Quản lý tài khoản" as UC8
  usecase "UC-09: Báo cáo Dashboard" as UC9
}

Reader --> UC0
Reader --> UC1
Reader --> UC2
Reader --> UC3

Librarian --> UC0
Librarian --> UC1
Librarian --> UC4
Librarian --> UC5
Librarian --> UC6
Librarian --> UC7
Librarian --> UC9

Admin --> UC8

UC4 ..> UC0 : <<include>>
UC5 ..> UC6 : <<extend>>
@enduml
```

---

## 2.3. Đặc tả Chi tiết 3 Use Case Trọng tâm (Theo mẫu Bảng 5.1)

### Đặc tả 1: UC-01 — Lập phiếu mượn sách
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | Lập phiếu mượn sách (`issueLoan`) |
| **Tác nhân chính** | Thủ thư (`LIBRARIAN` hoặc `ADMIN`) |
| **Tiền điều kiện** | Thủ thư đã đăng nhập; tài khoản bạn đọc đang `ACTIVE`; bản sao vật lý có mã vạch tồn tại trong kho. |
| **Luồng sự kiện chính** | 1. Thủ thư mở biểu mẫu "Lập phiếu mượn", chọn bạn đọc và đầu sách / mã vạch bản sao.<br>2. Hệ thống kiểm tra các điều kiện nghiệp vụ qua `canBorrowBook()`: chưa quá 5 cuốn đang mượn, không có sách quá hạn, không còn phí phạt chưa đóng, bản sao ở trạng thái `AVAILABLE` (hoặc `RESERVED` cho chính bạn đọc đó).<br>3. Hệ thống tính hạn trả mặc định = ngày mượn + 14 ngày.<br>4. Hệ thống tạo bản ghi `loans` với `status = 'ACTIVE'`, đổi `book_copies.status = 'BORROWED'`, nếu khớp phiếu đặt trước `READY` thì chuyển thành `FULFILLED`, ghi `audit_logs`.<br>5. Hệ thống hiển thị mã phiếu mượn mới và hạn trả. |
| **Luồng thay thế / Ngoại lệ** | - **3a.** Bạn đọc đã mượn đủ 5 cuốn / có sách quá hạn / còn phí phạt chưa đóng → Hệ thống từ chối với HTTP 400 và nêu rõ lý do.<br>- **3b.** Bản sao đang `BORROWED` hoặc `RESERVED` cho người khác → Hệ thống chặn và yêu cầu chọn bản sao khác. |
| **Hậu điều kiện** | Phiếu mượn mới được lưu vào CSDL; bản sao chuyển sang `BORROWED`. |

---

### Đặc tả 2: UC-02 — Trả sách & Tính phí phạt quá hạn
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | Trả sách & Tính phí phạt quá hạn (`previewReturn` / `returnLoan`) |
| **Tác nhân chính** | Thủ thư (`LIBRARIAN` hoặc `ADMIN`) |
| **Tiền điều kiện** | Thủ thư đã đăng nhập; phiếu mượn tồn tại ở trạng thái `ACTIVE`. |
| **Luồng sự kiện chính** | 1. Thủ thư chọn nút "Trả sách" trên phiếu mượn đang hoạt động.<br>2. Hệ thống gọi `previewReturn()` → `calculateLateFine()` để tự động tịnh tiến hạn trả nếu rơi vào Chủ nhật hoặc ngày lễ (`01/01, 30/04, 01/05, 02/09`), tính số ngày trễ và mức phạt lũy tiến (1–7 ngày: 5.000đ/ngày; 8–14 ngày: 10.000đ/ngày; từ ngày 15: 15.000đ/ngày; trần tối đa 200.000đ).<br>3. Thủ thư kiểm tra tình trạng sách (`GOOD`, `FAIR`, `DAMAGED`, `LOST`) và bấm xác nhận.<br>4. Hệ thống cập nhật `loans.status = 'RETURNED'`, `returned_at`. Nếu có tiền phạt (`> 0`), tạo bản ghi `fines` ở trạng thái `UNPAID`.<br>5. Hệ thống kiểm tra hàng đợi `reservations`: nếu có người đặt trước `PENDING` lâu nhất thì chuyển bản sao thành `RESERVED` và phiếu đặt trước thành `READY` (giữ chỗ 3 ngày); ngược lại chuyển bản sao thành `AVAILABLE`. |
| **Luồng thay thế / Ngoại lệ** | - **3a.** Sách báo `LOST` → Cộng thêm 150.000đ bồi thường vào bảng `fines` và chuyển bản sao sang trạng thái `LOST`.<br>- **1a.** Phiếu đã trả trước đó → Trả lỗi 400 "Phiếu mượn này đã được trả trước đó." |
| **Hậu điều kiện** | Phiếu mượn đóng lại; bản sao được giải phóng/giữ chỗ; phí phạt (nếu có) được ghi nhận. |

---

### Đặc tả 3: UC-03 — Gia hạn phiếu mượn trực tuyến
| Thuộc tính | Nội dung đặc tả |
|---|---|
| **Tên Use Case** | Gia hạn phiếu mượn trực tuyến (`renewLoan`) |
| **Tác nhân chính** | Bạn đọc (`READER`) hoặc Thủ thư |
| **Tiền điều kiện** | Người dùng đã đăng nhập; phiếu mượn đang `ACTIVE`. (Nếu là Bạn đọc thì chỉ được gia hạn phiếu của chính mình). |
| **Luồng sự kiện chính** | 1. Bạn đọc vào mục "Mượn / Trả & Gia hạn" và bấm nút "Gia hạn" tại phiếu cần kéo dài thời gian.<br>2. Hệ thống kiểm tra quyền sở hữu và gọi `canRenewLoan()`: phiếu đang `ACTIVE`, ngày hiện tại `<= due_date`, `renew_count < 2`, và đầu sách không có phiếu đặt trước `PENDING`/`READY`.<br>3. Hệ thống cộng thêm 7 ngày vào `due_date`, tăng `renew_count` lên 1, ghi `audit_logs`.<br>4. Hệ thống trả về thông tin phiếu với hạn trả mới. |
| **Luồng thay thế / Ngoại lệ** | - **2a.** Đã gia hạn đủ 2 lần (`renew_count = 2`) → Chặn và báo "Đã đạt giới hạn gia hạn tối đa 2 lần."<br>- **2b.** Phiếu đã quá hạn → Chặn và yêu cầu mang sách đến quầy trả.<br>- **2c.** Đầu sách đang có người đặt trước → Chặn gia hạn để nhường lượt cho hàng đợi.<br>- **2d.** Bạn đọc gửi request gia hạn phiếu của người khác → Trả HTTP 403 Forbidden. |
| **Hậu điều kiện** | `due_date` tăng thêm 7 ngày; `renew_count` tăng thêm 1. |
