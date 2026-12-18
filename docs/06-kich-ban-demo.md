# Phần 6: Hướng dẫn Chạy, Kịch bản Demo Sản phẩm & Hỏi đáp Bảo vệ

> **LƯU Ý QUAN TRỌNG TRƯỚC BUỔI BẢO VỆ:**  
> Vì dữ liệu mẫu (`PM-2026-0001` hạn +5 ngày, `PM-2026-0002` quá hạn 5 ngày) được tính theo ngày lúc nạp CSDL, ngay trước khi bảo vệ nhóm **bắt buộc chạy lệnh `npm run demo`** (hoặc `npm run seed:reset` rồi `npm start`) để nạp lại dữ liệu mới nhất theo đúng ngày hiện tại.

---

## 6.1. Hướng dẫn Cài đặt & Chạy sản phẩm
Mở terminal tại thư mục `c:\Users\chien\OneDrive\Máy tính\BTLWEB`:
```powershell
npm install
npm run build
npm run demo
```
Sau khi màn hình hiện `[QLThuVien] Máy chủ đang chạy tại http://localhost:3000`:
- Mở trình duyệt truy cập **`http://localhost:3000`** để trình diễn ứng dụng Web (8 màn hình React + cổng OPAC công khai).
- Mở file **`docs/QLThuVien-Bao-ve-BTL.pptx`** (PowerPoint 18 slide) hoặc **`docs/presentation.html`** (trình duyệt 18 slide, chạy 100% offline) để thuyết trình bảo vệ.

### Bộ dữ liệu mẫu (Seed `v1.3.0`) & Tài khoản minh họa
CSDL được nạp sẵn **320 người dùng** (5 Admin `AD001..AD005`, 15 Thủ thư `TT001..TT015`, 300 Bạn đọc `A45101..A45400` — gồm `sv15` và 12 tài khoản bội số `25` ở trạng thái `LOCKED`), **10 thể loại**, **130 đầu sách (100% có ảnh bìa OpenLibrary + SVG fallback `/api/books/:id/cover.svg`)**, **350 bản sao (`TLU-BK-001..350`)**, **14 phiếu mượn**, **4 đặt trước**, **4 phí phạt**, **10 nhật ký hệ thống** và **10 cấu hình `system_settings`**.

> **Nguyên tắc Bảo mật (Anti-Exposure):** Giao diện đăng nhập không hiển thị sẵn mật khẩu và không hardcode tài khoản/mật khẩu trong HTML/JS. Người thuyết trình nhập trực tiếp tài khoản demo bên dưới khi thao tác live.

| Vai trò | Họ tên (Mã thẻ) | Tên đăng nhập / Email | Mật khẩu seed |
|---|---|---|---|
| **Bạn đọc 1** | Lê Văn Hùng (`A45101`) | `sv01` / `sv01@thanglong.edu.vn` | `SinhVien@123` |
| **Bạn đọc 2** | Phạm Thu Thảo (`A45102`) | `sv02` / `sv02@thanglong.edu.vn` | `SinhVien@123` |
| **Bạn đọc có phạt** | Ngô Bảo Ngọc (`A45108`) | `sv08` / `sv08@thanglong.edu.vn` | `SinhVien@123` |
| **Tài khoản khóa** | Vũ Hoàng Nam (`A45115`, `LOCKED`) | `sv15` / `sv15@thanglong.edu.vn` | `SinhVien@123` |
| **Thủ thư** | Trần Thị Lan Anh (`TT001`) | `thuthu` / `thuthu@thanglong.edu.vn` | `ThuThu@123` |
| **Quản trị viên** | Nguyễn Minh Quân (`AD001`) | `admin` / `admin@thanglong.edu.vn` | `Admin@123` |

---

## 6.2. Kịch bản Demo Trực tiếp 5 Phút Xuyên suốt 4 Tác nhân

### Bước 0: Trang đăng nhập & Vai trò Khách (Guest OPAC — 45 giây)
1. Tại màn hình đăng nhập, chỉ ra giao diện cổng thông tin Thư viện Đại học Thăng Long (không lộ tài khoản/mật khẩu mẫu trên HTML/JS).
2. Bấm **Khách xem Trang chủ & Tra cứu kho sách (Không cần đăng nhập)** → trình bày bảng thống kê OPAC công khai (`130` đầu sách, `10` thể loại, `350` bản sao), lưới sách hiển thị **100% ảnh bìa** kèm phân trang (`24 / 48 / 130`), lọc theo thể loại và tra cứu sách tiếng Việt (`"Đắc Nhân Tâm"` / `"Nhà Giả Kim"`).
3. Chuyển sang tab **Đăng ký bạn đọc**, minh họa tự đăng ký tài khoản mới (ví dụ `tamnguyen`) để nhận mã thẻ tuần tự `BD-0001`.

### Bước 1: Vai trò Bạn đọc (`sv01` / `SinhVien@123` — 1,25 phút)
1. Đăng nhập `sv01` (có thể gõ username `sv01`, email hoặc mã thẻ `A45101`) → thấy chuông cảnh báo quá hạn `/api/notifications`, không có tab Tổng quan hay Quản trị nội bộ.
2. Tìm `"Clean Architecture"` (`0/1 bản`) → bấm **Đặt trước (`UC-02`)** tạo phiếu `PENDING` (chờ 30 ngày, hiển thị vị trí hàng đợi `queue_position`).
3. Tìm `"Clean Code"` (hoặc đầu sách còn trên kệ) → bấm **Yêu cầu mượn** để gửi yêu cầu mượn online (`REQUESTED`, giữ tạm bản sao tránh lệch tồn kho).
4. Vào **Mượn / Trả & Gia hạn**:
   - Gia hạn phiếu `PM-2026-0001` (`UC-03`) → cộng `+7` ngày thành công (`1/2`).
   - Gia hạn phiếu `PM-2026-0003` (đã gia hạn `2/2`) → hệ thống chặn đúng quy tắc.

### Bước 2: Vai trò Thủ thư (`thuthu` / `ThuThu@123` — 2 phút)
1. Đăng nhập `thuthu` → vào **Tổng quan (`UC-09`)**: trình bày 5 thẻ KPI, biểu đồ thể loại, cảnh báo phiếu quá hạn (`PM-2026-0002`) và bấm **Xuất báo cáo CSV**.
2. Vào **Mượn / Trả & Gia hạn**:
   - Ở danh sách chờ duyệt online, bấm **Duyệt** yêu cầu `REQUESTED` của `sv01` → chuyển sang `ACTIVE` hạn `+14` ngày.
   - Trả phiếu quá hạn `PM-2026-0002` (`UC-06 & UC-12`) → mở Modal xem trước phí phạt (tự tịnh tiến ngày lễ & Chủ nhật) và tùy chọn tình trạng sách / `% giá bìa` → xác nhận hoàn tất.
   - Mở **Quầy Quét Mã Nhanh (`quick-issue`)**: nhập mã thẻ `A45102` + mã vạch bản sao sẵn sàng → cấp phiếu tuần tự `PM-YYYY-NNNN` ngay lập tức.
3. Vào **Phí phạt quá hạn (`UC-07`)**: bấm **Thu phí** khoản phạt vừa sinh của `sv01` → mở **Biên lai thu phí phạt** sẵn sàng in.
4. Vào **Bạn đọc & Nhân sự**: chỉ ra Thủ thư có thể **Gia hạn thẻ (`+1` năm)** cho bạn đọc nhưng **không có** nút thêm tài khoản, đổi vai trò hay khóa tài khoản.

### Bước 3: Vai trò Quản trị viên (`admin` / `Admin@123` — 1 phút)
1. Đăng nhập `admin` → vào **Bạn đọc & Nhân sự (`UC-10`)**: xem đủ **320 tài khoản** (phân trang/tìm kiếm), cấp mới tài khoản, đổi vai trò (hiệu lực ngay trên JWT) và thử khóa/mở khóa tài khoản; thử đăng nhập `sv15` (`LOCKED`) bị chặn ngay HTTP `403`.
2. Vào **Quy định & Sao lưu**: trình bày bảng cấu hình động 10 tham số (`system_settings`: số cuốn tối đa `5`, số ngày mượn `14`, mức phạt, `%` đền bù mất sách) và bấm **Tải bản sao lưu JSON** an toàn (đã loại bỏ `password_hash`).

---

## 6.3. Bộ 15 Câu hỏi Vấn đáp Tủ từ Slide Học phần (Chương 1–9)

1. **Vì sao nhóm chọn tiến trình Lặp/Agile + TDD thay vì Thác nước?**
   → Vì yêu cầu thư viện (luật miễn ngày lễ, tự hết hạn giữ chỗ, mượn online 4 bước, đền bù `% giá bìa`, mở rộng 130 sách có bìa) thường xuyên tinh chỉnh; Agile + TDD giúp kiểm chứng hồi quy tự động qua từng vòng lặp thay vì dồn rủi ro xuống cuối.
2. **Nếu nhà trường đổi CSDL từ SQLite sang SQL Server/PostgreSQL, những tệp nào phải sửa?**
   → Chỉ viết lại các lớp trong `src/server/repositories/` theo `interfaces.ts` (kể cả `IUnitOfWork`). Tầng `domain/` (`dateUtils.ts`, `codeFormat.ts`, `fineCalculator.ts`, `loanPolicy.ts`, `bookCoverSvg.ts`, `permissions.ts`) và `services/` có `0%` phụ thuộc SQLite — được kiểm chứng tự động bởi `tests/unit/architecture.test.ts`.
3. **Vì sao phải tách bảng `books` và `book_copies`, và vì sao bỏ `fines.reader_id`?**
   → Tách `books`/`book_copies` để theo dõi từng bản sao vật lý theo mã vạch `TLU-BK-NNN` và hỗ trợ thanh lý `DISPOSED`/báo mất `LOST`; bỏ `fines.reader_id` vì suy xuất được từ `fines.loan_id -> loans.reader_id`, triệt tiêu phụ thuộc bắc cầu để đạt chuẩn **3NF nghiêm ngặt**.
4. **Sơ đồ Use Case khi nào dùng `<<include>>` và `<<extend>>`? Vì sao Đăng nhập không phải `<<include>>`?**
   → Đăng nhập (`UC-00`) là **tiền điều kiện** để vào hệ thống chứ không phải bước con trong luồng lập phiếu. Dự án dùng chuẩn 3 quan hệ: `UC-05 <<include>> UC-11` (luôn kiểm tra ĐK mượn & hạn thẻ), `UC-06 <<include>> UC-12` (luôn tính phí phạt & đền bù), và `UC-07 <<extend>> UC-06` (thu/miễn phạt chỉ mở rộng khi phát sinh tiền phạt).
5. **Hệ thống bảo đảm không lộ tài khoản/mật khẩu lên HTML, JS hay JSON như thế nào?**
   → Tuân thủ 5 nguyên tắc Anti-Exposure: (1) dùng `<input type="password">`, (2) gửi qua `POST` body tuyệt đối không dùng `GET`, (3) `0` mật khẩu hardcode trong `src/client/` và `dist/client/`, (4) backend không dùng `SELECT * FROM users` và không bao giờ trả `password_hash` trong JSON (kể cả file sao lưu JSON), (5) xóa sạch state mật khẩu ở form khi có lỗi hoặc chuyển tab — được quét kiểm chứng tự động trong `authSecurity.test.ts`.
6. **Vì sao tất cả 130/130 đầu sách luôn hiển thị được ảnh bìa kể cả khi mất mạng hoặc là sách tiếng Việt?**
   → Kết hợp ảnh bìa thật từ OpenLibrary cho các đầu sách quốc tế có ISBN phù hợp và endpoint nội bộ `GET /api/books/:id/cover.svg` sinh từ `renderBookCoverSvg` ở tầng `domain/` cho sách trong nước/tạo mới. Đồng thời thẻ `<img>` gắn `onError` fallback tự động về `/api/books/:id/cover.svg` nên không bao giờ bị vỡ ảnh (`empty_cover = 0`).
7. **Quy trình mượn sách Online 4 bước xử lý như thế nào để tránh 2 độc giả đặt/mượn cùng một cuốn sách?**
   → Khi Độc giả gửi yêu cầu mượn (`REQUESTED`), hệ thống chạy trong `SqliteUnitOfWork` (`BEGIN IMMEDIATE`) giữ tạm 1 bản sao `AVAILABLE` sang `RESERVED`. Nếu Độc giả hủy hoặc Thủ thư từ chối, bản sao lập tức được trả về `AVAILABLE` hoặc chuyển cho hàng đợi đặt trước; nếu Thủ thư duyệt, bản sao chuyển sang `BORROWED`.
8. **Thế nào là mô-đun có kết dính cao (High Cohesion) và ghép nối lỏng (Low Coupling) trong dự án?**
   → `fineCalculator.ts` và `bookCoverSvg.ts` mỗi file chỉ đảm nhiệm một trách nhiệm thuần túy (High Cohesion); `LoanService` làm việc với DB thông qua interface repository và `IUnitOfWork` thay vì gọi thẳng SQLite (Low Coupling).
9. **Giải thích câu nói của Dijkstra: *"Kiểm thử cho thấy lỗi có mặt, không chứng minh lỗi vắng mặt"* bằng ví dụ trong dự án?**
   → Không thể thử mọi ngày trong năm, nên nhóm dùng **Phân lớp tương đương & Giá trị biên** (`0, 1, 7, 8, 14, 15, 20, 21` ngày, `4 vs 5` cuốn, `1 vs 2` lần gia hạn) để tối đa hóa khả năng bắt lỗi tại các điểm chuyển bậc.
10. **Chỉ ra minh chứng nhóm đã thực hiện TDD?**
    → Lịch sử Git lưu 3 commit liên tiếp: `8cf9ed4` (Red: 12 failed), `b12c001` (Green: 14 passed), `a6ad0e5` (Refactor: tách `FINE_POLICY` và `adjustDueDateForHolidays`, 14/14 test vẫn pass).
11. **Khi viết Unit Test cho tầng Service, làm sao không chạm vào CSDL thật?**
    → Dùng Mock Repositories (`vi.fn()`) và mock `IUnitOfWork` tiêm qua constructor trong `loanService.test.ts`, `reservationService.test.ts`, `fineUserService.test.ts`, `bookReportService.test.ts`.
12. **Khi dùng AI hỗ trợ lập trình/sinh test, ai kiểm soát oracle (giá trị mong đợi)?**
    → Thành viên nhóm đối chiếu đặc tả làm oracle (Chương 9). Thực tế nhóm đã hiệu chỉnh ca `2026-12-13` rơi Chủ nhật theo luật tịnh tiến ngày nghỉ và bổ sung `Buffer` decoding cho endpoint `image/svg+xml` trong test tích hợp.
13. **Sau khi bàn giao, kế hoạch bảo trì theo Chương 8 gồm những loại nào?**
    → Bảo trì sửa lỗi (`PATCH`), thích nghi (đổi CSDL sang SQL Server/PostgreSQL), hoàn thiện (`MINOR`: mở rộng quy trình 4 bước, 130 sách có bìa, Excel test report), và phòng ngừa (giữ độ bao phủ Domain `97,37%`).
14. **Quá 3 ngày không đến lấy sách đặt trước (`READY`) thì sao?**
    → Cơ chế *lazy expiration* (`expireStaleReservations()` chạy lúc khởi động và trước mỗi request `/api`) tự chuyển phiếu `READY` quá 3 ngày (hoặc `PENDING` quá 30 ngày) sang `EXPIRED` và gọi `releaseOrPromoteCopy()` chuyển ngay bản sao đó sang `READY` (+3 ngày) cho người `PENDING` kế tiếp hoặc trả về `AVAILABLE`.
15. **Hai thủ thư lập phiếu mượn cùng lúc có bị trùng mã phiếu hay xung đột bản sao không?**
    → Không: `issueLoan` và `quickIssue` chạy trọn vẹn trong `SqliteUnitOfWork` (`BEGIN IMMEDIATE` khóa ghi ở SQLite), sinh mã tuần tự `PM-YYYY-NNNN` và chốt chặn cuối bằng ràng buộc `UNIQUE` ở cột `loan_code`.
