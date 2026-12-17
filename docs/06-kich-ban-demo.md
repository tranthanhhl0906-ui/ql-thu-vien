# Phần 6: Hướng dẫn Chạy, Kịch bản Demo Sản phẩm & Hỏi đáp Bảo vệ

> **LƯU Ý QUAN TRỌNG TRƯỚC BUỔI BẢO VỆ:**  
> Vì dữ liệu mẫu (`PM-2026-0001` hạn +5 ngày, `PM-2026-0002` quá hạn 5 ngày) được tính theo ngày lúc nạp CSDL, ngay trước khi bảo vệ nhóm **bắt buộc chạy lệnh `npm run demo`** (hoặc chạy `npm run seed:reset` rồi `npm start`) để xóa và nạp lại dữ liệu mới nhất theo đúng ngày bảo vệ.

---

## 6.1. Hướng dẫn Cài đặt & Chạy sản phẩm
Mở terminal tại thư mục `c:\Users\chien\OneDrive\Máy tính\BTLWEB`:
```powershell
npm install
npm run build
npm run demo
```
Sau khi màn hình hiện `[QLThuVien] Máy chủ đang chạy tại http://localhost:3000`:
- Mở trình duyệt truy cập **`http://localhost:3000`** để vào ứng dụng Web.
- Mở file **`docs/QLThuVien-Bao-ve-BTL.pptx`** (PowerPoint 16 slide) hoặc **`docs/presentation.html`** (trình duyệt 16 slide, chạy 100% offline) để trình chiếu thuyết trình bảo vệ.

### Bộ dữ liệu mẫu (Seed) & Tài khoản Demo (1-click trên màn hình đăng nhập)
CSDL được nạp sẵn **20 người dùng** (2 Admin, 3 Thủ thư, 15 Bạn đọc — có tài khoản `sv15` ở trạng thái `LOCKED`), **12 đầu sách / 36 bản sao**, **14 phiếu mượn**, **4 đặt trước**, **4 phí phạt** và **10 nhật ký thao tác**; giao diện áp dụng thiết kế **Swiss Modernism 2.0** (`design-system/qlthuvien/`).

| Vai trò | Họ tên (Mã thẻ) | Email | Mật khẩu |
|---|---|---|---|
| **Thủ thư** | Trần Thị Lan Anh (`TT001`) | `thuthu@thanglong.edu.vn` | `ThuThu@123` |
| **Quản trị viên** | Nguyễn Minh Quân (`AD001`) | `admin@thanglong.edu.vn` | `Admin@123` |
| **Bạn đọc 1** | Lê Văn Hùng (`A45101`) | `sv01@thanglong.edu.vn` | `SinhVien@123` |
| **Bạn đọc 2** | Phạm Thu Thảo (`A45102`) | `sv02@thanglong.edu.vn` | `SinhVien@123` |
| **Bạn đọc có phạt** | Ngô Bảo Ngọc (`A45108`) | `sv08@thanglong.edu.vn` | `SinhVien@123` |
| **Tài khoản khóa** | Vũ Hoàng Nam (`A45115`, `LOCKED`) | `sv15@thanglong.edu.vn` | `SinhVien@123` |

---

## 6.2. Kịch bản Demo Trực tiếp 5 Phút (End-to-End)

### Bước 1: Vai trò Bạn đọc (`sv01@thanglong.edu.vn` — Lê Văn Hùng)
1. Bấm nút đăng nhập nhanh **Bạn đọc 1** (vào thẳng **Kho sách & Tra cứu** — Bạn đọc không có quyền xem Dashboard nội bộ).
2. Tìm `"Clean Architecture"` → thấy hiển thị `Hết trên kệ (0/1 bản)` → bấm **Đặt trước** (`UC-02`) để tạo phiếu đặt trước `PENDING` (hiệu lực 30 ngày).
3. Vào **Mượn / Trả & Gia hạn**:
   - Tại phiếu `PM-2026-0001` (*Clean Code*, `renew_count = 0`), bấm **Gia hạn** (`UC-03`) → hệ thống cộng +7 ngày vào hạn trả và chuyển thành `1/2`.
   - Tại phiếu `PM-2026-0003` (*Design Patterns*, `renew_count = 2`), bấm **Gia hạn** → hệ thống chặn và báo *"Đã đạt giới hạn gia hạn tối đa 2 lần"*.

### Bước 2: Vai trò Thủ thư (`thuthu@thanglong.edu.vn` — Trần Thị Lan Anh)
1. Đăng xuất và bấm đăng nhập nhanh **Thủ thư**.
2. Vào **Tổng quan (`UC-09`)**: trình bày 5 thẻ KPI, biểu đồ thể loại, danh sách **Cảnh báo phiếu quá hạn** (`PM-2026-0002`).
3. Vào **Mượn / Trả & Gia hạn**:
   - Bấm **Trả sách (`UC-06`)** tại phiếu quá hạn `PM-2026-0002` → mở **Modal xem trước phí phạt (`UC-12`)** hiển thị rõ hạn gốc, hạn hiệu lực sau tịnh tiến ngày nghỉ, số ngày trễ và số tiền phạt tự động → bấm **Hoàn tất trả sách**.
   - Bấm **Lập phiếu mượn (`UC-05`)**, chọn bạn đọc `A45102 — Phạm Thu Thảo` và một bản sao còn trên kệ → xác nhận tạo phiếu mới có mã tuần tự `PM-YYYY-NNNN` (ví dụ `PM-2026-0015`, hạn +14 ngày).
4. Vào **Phí phạt quá hạn (`UC-07`)**: bấm **Thu phí** cho khoản phạt vừa sinh của Lê Văn Hùng → trạng thái chuyển sang `Đã thu`.
5. Vào **Bạn đọc & Nhân sự**: chỉ ra chế độ **chỉ xem** của Thủ thư — không có nút "Thêm tài khoản" hay nút "Khóa" (bảo mật chặt theo phân quyền).

### Bước 3: Vai trò Quản trị viên (`admin@thanglong.edu.vn`)
1. Đăng nhập **Quản trị viên**, vào **Bạn đọc & Nhân sự (`UC-10`)** → thấy nút **+ Thêm tài khoản** và nút **Khóa / Mở khóa** để cấp thẻ bạn đọc hoặc nhân sự mới.

---

## 6.3. Bộ 12 Câu hỏi Vấn đáp Tủ từ Slide Học phần (Chương 1–9)

1. **Vì sao nhóm chọn tiến trình Lặp/Agile + TDD thay vì Thác nước?**
   → Vì yêu cầu thư viện (như luật miễn ngày lễ, tự hết hạn giữ chỗ đặt trước) dễ thay đổi; Agile kết hợp TDD giúp phát hiện lỗi sớm thay vì dồn kiểm thử xuống cuối (như bài học sự cố Healthcare.gov Chương 2).
2. **Nếu nhà trường đổi CSDL từ SQLite sang SQL Server, những tệp nào phải sửa?**
   → Chỉ viết lại các lớp trong `src/server/repositories/` theo `interfaces.ts` (kể cả `IUnitOfWork`). Tầng `domain/` (`dateUtils.ts`, `codeFormat.ts`, `fineCalculator.ts`, `loanPolicy.ts`) và `services/` hoàn toàn không phụ thuộc SQLite — điều này được kiểm chứng tự động bởi `tests/unit/architecture.test.ts`.
3. **Vì sao phải tách bảng `books` và `book_copies`, và vì sao bỏ `fines.reader_id`?**
   → Tách `books`/`book_copies` để theo dõi từng bản sao vật lý theo mã vạch (`TLU-BK-NNN`); bỏ `fines.reader_id` vì suy ra được từ `fines.loan_id -> loans.reader_id`, loại bỏ phụ thuộc bắc cầu để đạt chuẩn **3NF nghiêm ngặt**.
4. **Sơ đồ Use Case khi nào dùng `<<include>>` và `<<extend>>`? Vì sao Đăng nhập không phải `<<include>>`?**
   → Đăng nhập (`UC-00`) là **tiền điều kiện** để vào hệ thống chứ không phải một bước con trong luồng lập phiếu. Dự án chỉ dùng đúng 3 quan hệ: `UC-05 <<include>> UC-11` (lập phiếu luôn kiểm tra điều kiện), `UC-06 <<include>> UC-12` (trả sách luôn tính phí phạt), và `UC-07 <<extend>> UC-06` (thu/miễn phí phạt chỉ mở rộng khi phát sinh tiền phạt).
5. **Thế nào là mô-đun có kết dính cao (High Cohesion) và ghép nối lỏng (Low Coupling) trong dự án?**
   → `fineCalculator.ts` chỉ làm đúng một việc là tính phí phạt (High Cohesion); `LoanService` giao tiếp với DB qua các interface repository và `IUnitOfWork` thay vì gọi thẳng `DatabaseSync` (Low Coupling).
6. **Giải thích câu nói của Dijkstra: *"Kiểm thử cho thấy lỗi có mặt, không chứng minh lỗi vắng mặt"* bằng ví dụ trong dự án?**
   → Không thể kiểm thử mọi ngày trong năm, nên nhóm dùng kỹ thuật **Phân lớp tương đương & Giá trị biên** (`0, 1, 7, 8, 14, 15, 20, 21` ngày) để tối đa hóa khả năng phát hiện lỗi tại các điểm chuyển bậc.
7. **Chỉ ra minh chứng nhóm đã thực hiện TDD?**
   → Lịch sử Git có 3 commit nối tiếp rõ ràng: `8cf9ed4` (Red: 12 failed), `b12c001` (Green: 14 passed), `a6ad0e5` (Refactor: tách `FINE_POLICY` và `adjustDueDateForHolidays`, test vẫn pass 100%).
8. **Khi viết Unit Test cho tầng Service, làm sao không chạm vào CSDL thật?**
   → Dùng Mock Repositories (`vi.fn()`) và mock `IUnitOfWork` tiêm qua constructor trong `loanService.test.ts`, `reservationService.test.ts`, `fineUserService.test.ts`.
9. **Khi dùng AI hỗ trợ lập trình/sinh test, ai kiểm soát oracle (giá trị mong đợi)?**
   → Kỹ sư/thành viên nhóm phải đối chiếu đặc tả để làm oracle (Chương 9). Thực tế khi kiểm thử `2026-12-13` (Chủ nhật), nhóm đã phát hiện và hiệu chỉnh kỳ vọng dựa trên luật tịnh tiến ngày nghỉ thay vì tin mù quáng vào con số giả định ban đầu.
10. **Sau khi bàn giao, kế hoạch bảo trì theo Chương 8 gồm những loại nào?**
    → Bảo trì sửa lỗi (`PATCH`), thích nghi (đổi CSDL/SSO), hoàn thiện (`MINOR` thêm xuất Excel/gửi email nhắc hạn), và bảo trì phòng ngừa (refactoring giữ độ bao phủ cao).
11. **Quá 3 ngày không đến lấy sách đặt trước (`READY`) thì sao?**
    → Hệ thống áp dụng cơ chế *lazy expiration* (chạy khi khởi động và trước mỗi request `/api` thông qua `expireStaleReservations()`): phiếu `READY` quá 3 ngày (hoặc `PENDING` quá 30 ngày) tự động chuyển sang `EXPIRED`; nếu đang giữ bản sao (`held_copy_id`), hàm `releaseOrPromoteCopy()` lập tức chuyển bản sao đó sang `READY` (+3 ngày) cho bạn đọc `PENDING` kế tiếp, hoặc trả về `AVAILABLE` nếu hết hàng đợi. Tương tự khi người đang giữ chỗ bấm hủy.
12. **Hai thủ thư lập phiếu mượn cùng lúc có bị trùng mã phiếu hay xung đột dữ liệu không?**
    → Không: `issueLoan` bọc toàn bộ thao tác đọc sequence và ghi `loans`/`book_copies` trong một giao dịch nguyên tử `IUnitOfWork` (`BEGIN IMMEDIATE` khóa ghi ở SQLite), kết hợp sinh mã tuần tự `PM-YYYY-NNNN` và chốt chặn cuối là ràng buộc `UNIQUE` trên cột `loan_code`.
