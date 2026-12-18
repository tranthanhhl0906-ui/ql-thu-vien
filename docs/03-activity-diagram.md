# Phần 3: Sơ đồ Hoạt động — Activity Diagram (Swimlane)

> **Hướng dẫn xuất ảnh từ PlantUML:** Mở các file `.puml` trong `docs/diagrams/` bằng VS Code (cài extension *PlantUML*) hoặc dán nội dung lên `https://www.plantuml.com/plantuml` để xuất file ảnh `.png`/`.svg`.

---

## 3.1. Quy trình 1: Mượn sách Online 4 bước & Lập phiếu tại quầy / Quét mã nhanh (UC-05 & UC-11)

### Sơ đồ Mermaid Swimlane
```mermaid
flowchart LR
    subgraph TacNhan ["👩‍💼 Bạn đọc (Online) / Thủ thư (Quầy)"]
        direction TB
        Start(["Bắt đầu"]) --> A1["Gửi yêu cầu Online (REQUESTED)<br/>hoặc Quét mã thẻ + barcode tại quầy"]
        A2["Thủ thư duyệt phiếu &<br/>giao sách (+14 ngày)"] --> EndOk(["Kết thúc"])
    end

    subgraph HeThong ["⚙️ Hệ thống QLThuVien"]
        direction TB
        S0["Mở transaction<br/>(Unit of Work)"] --> S1["UC-11: Kiểm tra ĐK mượn<br/>(ACTIVE, thẻ còn hạn, &lt;5 cuốn, 0 nợ/trễ)"]
        S1 --> D1{"Đủ điều kiện<br/>bạn đọc & hạn thẻ?"}
        D1 -- Không --> E1["Từ chối (HTTP 400)"] --> EndFail(["Kết thúc lỗi"])
        D1 -- Có --> D2{"Bản sao AVAILABLE hoặc<br/>RESERVED đúng bạn đọc?"}
        D2 -- Không --> E2["Báo bản sao không sẵn sàng"] --> EndFail
        D2 -- Có --> S2["Sinh mã tuần tự PM-YYYY-NNNN<br/>(lấy tham số từ system_settings)"]
        S3["Commit transaction"]
    end

    subgraph CSDL ["🗄️ CSDL SQLite 3NF"]
        direction TB
        DB1["INSERT/UPDATE loans<br/>(REQUESTED → ACTIVE, hạn +14 ngày)"] --> DB2["UPDATE book_copies<br/>SET status = BORROWED"]
        DB2 --> D3{"Khớp đặt trước<br/>READY?"}
        D3 -- Có --> DB3["Đánh dấu FULFILLED<br/>(chuyển bản cũ nếu khác)"] --> DB4["INSERT audit_logs"]
        D3 -- Không --> DB4
    end

    A1 --> S0
    S2 --> DB1
    DB4 --> S3
    S3 --> A2
```

### Mã nguồn PlantUML Swimlane
Tệp nguồn: [docs/diagrams/activity-muon-sach.puml](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams/activity-muon-sach.puml)

```plantuml
@startuml
|Bạn đọc / Thủ thư|
start
:Gửi yêu cầu mượn Online (REQUESTED) hoặc Quét mã tại quầy;
|Hệ thống QLThuVien|
:Mở transaction (Unit of Work);
:Kiểm tra ĐK mượn & Hạn thẻ (UC-11);
if (Thẻ ACTIVE còn hạn, mượn < 5, 0 quá hạn/nợ phạt?) then (Không)
  :Từ chối lập phiếu (HTTP 400);
  stop
else (Có)
  if (Bản sao AVAILABLE hoặc RESERVED đúng bạn đọc?) then (Không)
    :Báo bản sao không sẵn sàng;
    stop
  else (Có)
    :Sinh mã tuần tự PM-YYYY-NNNN;
    |CSDL|
    :Lưu loans (REQUESTED hoặc ACTIVE, hạn +14 ngày);
    :Cập nhật book_copies (RESERVED tạm hoặc BORROWED);
    if (Khớp đặt trước READY?) then (Có)
      :UPDATE reservations SET status = FULFILLED;
      if (Đã giữ bản sao khác?) then (Có)
        :Giải phóng hoặc chuyển bản sao đó cho người kế tiếp;
      endif
    endif
    :INSERT audit_logs;
    |Hệ thống QLThuVien|
    :Commit transaction;
  endif
endif
|Bạn đọc / Thủ thư|
:Thủ thư duyệt & giao sách kèm hạn trả;
stop
@enduml
```

---

## 3.2. Quy trình 2: Trả sách, Tính phí phạt / Đền bù `% Giá bìa` & Giữ chỗ (UC-06 & UC-12)

### Sơ đồ Mermaid Swimlane
```mermaid
flowchart LR
    subgraph ThuThu ["👩‍💼 Thủ thư"]
        direction TB
        Start(["Bắt đầu"]) --> A1["Chọn 'Trả sách' hoặc<br/>quét barcode tại Quầy nhanh"]
        A2["Xem bảng tính phạt / % giá bìa,<br/>chọn tình trạng sách hoặc Mất sách"]
        A3["Hoàn tất nhận sách &<br/>in biên lai phạt (nếu có)"] --> EndOk(["Kết thúc"])
    end

    subgraph HeThong ["⚙️ Hệ thống QLThuVien"]
        direction TB
        S1["UC-12: Tịnh tiến due_date<br/>qua Chủ nhật & ngày lễ VN"] --> S2["Tính phạt trễ (5k/10k/15k, trần 200k)<br/>+ đền bù hư hỏng/mất % cover_price"]
        S3["Mở 1 transaction<br/>(Unit of Work)"]
        S4["Commit transaction"]
    end

    subgraph CSDL ["🗄️ CSDL SQLite 3NF"]
        direction TB
        DB1["UPDATE loans<br/>SET status=RETURNED, returned_at"] --> D1{"Tổng phạt<br/>(trễ + đền bù) > 0?"}
        D1 -- Có --> DB2["INSERT fines<br/>(loan_id, days_late, amount, UNPAID)"] --> D2
        D1 -- Không --> D2{"Báo mất sách<br/>(lost = true)?"}
        D2 -- Có --> DB3["UPDATE book_copies<br/>SET status = LOST"] --> DB6["INSERT audit_logs"]
        D2 -- Không --> D3{"Có reservation<br/>PENDING cũ nhất?"}
        D3 -- Có --> DB4["copy = RESERVED<br/>reservation = READY<br/>(held_copy_id, +3 ngày)"] --> DB6
        D3 -- Không --> DB5["copy = AVAILABLE<br/>& cập nhật condition"] --> DB6
    end

    A1 --> S1
    S2 --> A2
    A2 --> S3
    S3 --> DB1
    DB6 --> S4
    S4 --> A3
```

### Mã nguồn PlantUML Swimlane
Tệp nguồn: [docs/diagrams/activity-tra-sach.puml](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams/activity-tra-sach.puml)

```plantuml
@startuml
|Thủ thư|
start
:Chọn "Trả sách" hoặc quét barcode tại Quầy nhanh;
|Hệ thống QLThuVien|
:Tịnh tiến due_date qua Chủ nhật & ngày lễ VN;
:Tính phạt trễ 5k/10k/15k + đền bù % giá bìa cover_price (UC-12);
:Trả về bảng xem trước phí phạt;
|Thủ thư|
:Kiểm tra tình trạng sách (NEW/GOOD/FAIR/DAMAGED hoặc Mất sách);
:Xác nhận hoàn tất trả sách;
|Hệ thống QLThuVien|
:Mở 1 transaction (Unit of Work);
|CSDL|
:UPDATE loans SET status = RETURNED, returned_at;
if (Tổng phạt (trễ + đền bù % giá bìa) > 0?) then (Có)
  :INSERT fines (loan_id, days_late, amount, UNPAID);
endif
if (Báo mất sách?) then (Có)
  :UPDATE book_copies SET status = LOST;
else (Không)
  if (Có phiếu đặt trước PENDING cũ nhất?) then (Có)
    :UPDATE book_copies SET status = RESERVED, condition;
    :UPDATE reservations SET status = READY, held_copy_id, expires_at = +3 ngày;
  else (Không)
    :UPDATE book_copies SET status = AVAILABLE, condition;
  endif
endif
:INSERT audit_logs;
|Hệ thống QLThuVien|
:Commit transaction & trả kết quả;
stop
@enduml
```

---

## 3.3. Quy trình 3: Gia hạn phiếu mượn trực tuyến (UC-03)

### Sơ đồ Mermaid Swimlane
```mermaid
flowchart LR
    subgraph TacNhan ["👤 Bạn đọc / Thủ thư"]
        direction TB
        Start(["Bắt đầu"]) --> R1["Chọn 'Gia hạn'<br/>tại phiếu đang mượn"]
        R2["Nhận thông báo<br/>hạn trả mới (+7 ngày)"] --> EndOk(["Kết thúc"])
    end

    subgraph HeThong ["⚙️ Hệ thống QLThuVien"]
        direction TB
        D0{"Đúng chủ phiếu<br/>hoặc Thủ thư/Admin?"} -- Không --> E0["HTTP 403 Forbidden"] --> EndFail(["Kết thúc lỗi"])
        D0 -- Có --> S0["Mở transaction<br/>(Unit of Work)"]
        S0 --> D1{"ACTIVE và<br/>today <= due_date?"}
        D1 -- Không --> E1["Báo lỗi quá hạn / đã trả"] --> EndFail
        D1 -- Có --> D2{"renew_count < max_renew (2)?"}
        D2 -- Không --> E2["Báo lỗi tối đa 2 lần"] --> EndFail
        D2 -- Có --> D3{"Không có người<br/>đặt trước?"}
        D3 -- Không --> E3["Báo lỗi nhường đặt trước"] --> EndFail
        S1["Commit transaction"]
    end

    subgraph CSDL ["🗄️ CSDL SQLite 3NF"]
        direction TB
        DB1["UPDATE loans<br/>SET due_date = +7 ngày,<br/>renew_count += 1"] --> DB2["INSERT audit_logs"]
    end

    R1 --> D0
    D3 -- Có --> DB1
    DB2 --> S1
    S1 --> R2
```

### Mã nguồn PlantUML Swimlane
Tệp nguồn: [docs/diagrams/activity-gia-han.puml](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams/activity-gia-han.puml)

```plantuml
@startuml
|Bạn đọc / Thủ thư|
start
:Chọn "Gia hạn" tại phiếu đang mượn;
|Hệ thống QLThuVien|
if (Đúng chủ phiếu hoặc Thủ thư/Admin?) then (Không)
  :Từ chối quyền (HTTP 403);
  stop
else (Có)
  :Mở transaction (Unit of Work);
  if (Phiếu ACTIVE và today <= due_date?) then (Không)
    :Báo lỗi: Phiếu đã quá hạn hoặc đã trả;
    stop
  elseif (renew_count < max_renew_count?) then (Không)
    :Báo lỗi: Đã đạt tối đa 2 lần gia hạn;
    stop
  elseif (Đầu sách không có đặt trước PENDING/READY?) then (Không)
    :Báo lỗi: Nhường sách cho người đặt trước;
    stop
  else (Có)
    |CSDL|
    :UPDATE loans SET due_date = +7 ngày, renew_count += 1;
    :INSERT audit_logs;
    |Hệ thống QLThuVien|
    :Commit transaction;
    |Bạn đọc / Thủ thư|
    :Hiển thị hạn trả mới;
  endif
endif
stop
@enduml
```

---

## 3.4. Quy trình 4: Tự động hết hạn giữ chỗ đặt trước (Lazy Expiration)
Tệp nguồn: [docs/diagrams/activity-het-han-dat-truoc.puml](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams/activity-het-han-dat-truoc.puml)

```plantuml
@startuml
|Hệ thống (Middleware / Khởi động)|
start
:Nhận request /api hoặc khởi động máy chủ;
|Hệ thống QLThuVien|
:Mở transaction (Unit of Work);
|CSDL|
:Tìm các phiếu PENDING/READY có expires_at < today;
if (Có phiếu quá hạn?) then (Không)
  :Không có thay đổi;
  stop
else (Có)
  :Bước 1: Đánh dấu EXPIRED cho toàn bộ PENDING quá hạn;
  while (Còn phiếu READY quá hạn?) is (Có)
    :UPDATE reservations SET status = EXPIRED;
    if (Còn phiếu PENDING hợp lệ cho đầu sách?) then (Có)
      :Giữ bản sao RESERVED và markReady (+3 ngày) cho người kế tiếp;
    else (Không)
      :Giải phóng bản sao về AVAILABLE;
    endif
  endwhile (Hết)
  :Ghi audit_logs (EXPIRE_RESERVATION);
  |Hệ thống QLThuVien|
  :Commit transaction;
endif
stop
@enduml
```
