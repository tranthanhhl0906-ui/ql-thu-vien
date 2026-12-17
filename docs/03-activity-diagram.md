# Phần 3: Sơ đồ Hoạt động — Activity Diagram (Swimlane)

## 3.1. Quy trình 1: Mượn sách tại quầy (`issueLoan`)

```mermaid
flowchart TD
    Start([Bắt đầu]) --> A1["Thủ thư: Chọn bạn đọc & mã vạch bản sao"]
    A1 --> S1["Hệ thống: Kiểm tra trạng thái tài khoản & số sách đang mượn"]
    S1 --> D1{"Tài khoản ACTIVE,<br/>đang mượn < 5,<br/>không quá hạn/nợ phạt?"}
    D1 -- Không --> E1["Hiển thị thông báo từ chối (HTTP 400)"] --> EndFail([Kết thúc])
    D1 -- Có --> S2["Kiểm tra trạng thái bản sao"]
    S2 --> D2{"Bản sao AVAILABLE<br/>hoặc RESERVED cho đúng bạn đọc?"}
    D2 -- Không --> E2["Thông báo bản sao không sẵn sàng"] --> EndFail
    D2 -- Có --> S3["Tạo phiếu mượn (hạn +14 ngày)<br/>Cập nhật copy = BORROWED"]
    S3 --> D3{"Có phiếu đặt trước READY<br/>của bạn đọc này?"}
    D3 -- Có --> S4["Cập nhật reservation = FULFILLED"] --> S5["Ghi audit_logs & trả về mã phiếu"]
    D3 -- Không --> S5
    S5 --> A2["Thủ thư: Giao sách & thông báo hạn trả"] --> EndOk([Kết thúc])
```

---

## 3.2. Quy trình 2: Trả sách, Tính phí phạt & Giữ chỗ đặt trước (`returnLoan`)

```mermaid
flowchart TD
    Start([Bắt đầu]) --> A1["Thủ thư: Chọn 'Trả sách' trên phiếu ACTIVE"]
    A1 --> S1["Hệ thống: Tịnh tiến due_date nếu rơi vào Chủ nhật / Ngày lễ VN"]
    S1 --> S2["Tính daysLate = returnDate - effectiveDueDate"]
    S2 --> D1{"daysLate > 0?"}
    D1 -- Có --> S3["Tính phạt lũy tiến 5k/10k/15k (trần 200.000đ)"] --> A2["Hiển thị Modal xem trước phí phạt & chọn tình trạng sách"]
    D1 -- Không --> S4["Phí trễ hạn = 0đ"] --> A2
    A2 --> A3["Thủ thư: Xác nhận hoàn tất trả sách"]
    A3 --> S5["Cập nhật loans.status = RETURNED"]
    S5 --> D2{"Tổng phạt (trễ + mất sách) > 0?"}
    D2 -- Có --> S6["Tạo bản ghi fines (UNPAID)"] --> D3
    D2 -- Không --> D3{"Sách bị mất (LOST)?"}
    D3 -- Có --> S7["Đặt copy.status = LOST"] --> S10["Ghi audit_logs"]
    D3 -- Không --> D4{"Có reservation PENDING cho đầu sách?"}
    D4 -- Có --> S8["Chuyển copy = RESERVED<br/>Chuyển reservation cũ nhất = READY (+3 ngày)"] --> S10
    D4 -- Không --> S9["Chuyển copy = AVAILABLE"] --> S10
    S10 --> EndOk([Kết thúc])
```

---

## 3.3. Quy trình 3: Gia hạn phiếu mượn trực tuyến (`renewLoan`)

```mermaid
flowchart TD
    Start([Bắt đầu]) --> R1["Bạn đọc: Chọn 'Gia hạn' tại phiếu đang mượn"]
    R1 --> S1{"Đúng chủ phiếu hoặc Thủ thư?"}
    S1 -- Không --> E1["Từ chối quyền (HTTP 403)"] --> EndFail([Kết thúc])
    S1 -- Có --> S2{"Phiếu ACTIVE và<br/>chưa quá hạn (today <= due_date)?"}
    S2 -- Không --> E2["Báo lỗi: Phiếu đã quá hạn / đã trả"] --> EndFail
    S2 -- Có --> S3{"renew_count < 2?"}
    S3 -- Không --> E3["Báo lỗi: Đã đạt tối đa 2 lần gia hạn"] --> EndFail
    S3 -- Có --> S4{"Đầu sách có người đặt trước<br/>PENDING / READY?"}
    S4 -- Có --> E4["Báo lỗi: Cần nhường sách cho người đặt trước"] --> EndFail
    S4 -- Không --> S5["Cộng due_date +7 ngày<br/>Tăng renew_count += 1<br/>Ghi audit_logs"]
    S5 --> R2["Hiển thị hạn trả mới thành công"] --> EndOk([Kết thúc])
```

---

## 3.4. Mã nguồn PlantUML Swimlane (Tùy chọn xuất hình báo cáo)
```plantuml
@startuml
|Bạn đọc / Thủ thư|
start
:Chọn "Trả sách" trên phiếu ACTIVE;
|Hệ thống QLThuVien|
:Tịnh tiến hạn trả qua Chủ nhật & Lễ;
:Tính số ngày trễ & phạt lũy tiến;
:Trả về bảng xem trước phí phạt;
|Bạn đọc / Thủ thư|
:Kiểm tra tình trạng sách & Xác nhận;
|Hệ thống QLThuVien|
:Đóng phiếu mượn (RETURNED);
if (Có phí phạt > 0?) then (Có)
  :Tạo khoản phạt UNPAID trong fines;
endif
if (Có người đặt trước PENDING?) then (Có)
  :Đặt bản sao = RESERVED;
  :Chuyển đặt trước sang READY (+3 ngày);
else (Không)
  :Đặt bản sao = AVAILABLE;
endif
:Ghi audit_logs;
stop
@enduml
```
