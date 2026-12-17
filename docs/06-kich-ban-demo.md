# Phần 6: Hướng dẫn Chạy, Kịch bản Demo Sản phẩm & Hỏi đáp Bảo vệ

## 6.1. Hướng dẫn Cài đặt & Chạy sản phẩm (1 lệnh)
Mở terminal tại thư mục `c:\Users\chien\OneDrive\Máy tính\BTLWEB`:
```powershell
npm install
npm run build
npm start
```
Sau khi màn hình hiện `[QLThuVien] Máy chủ đang chạy tại http://localhost:3000`:
- Mở trình duyệt truy cập **`http://localhost:3000`** để vào ứng dụng Web.
- Mở file **`docs/presentation.html`** trực tiếp trên trình duyệt để trình chiếu 15 slide thuyết trình bảo vệ (hỗ trợ chạy 100% offline).

### Danh sách Tài khoản Demo sẵn có (1-click trên màn hình đăng nhập)
| Vai trò | Họ tên (Mã thẻ) | Email | Mật khẩu |
|---|---|---|---|
| **Thủ thư** | Trần Thị Lan Anh (`TT001`) | `thuthu@thanglong.edu.vn` | `ThuThu@123` |
| **Quản trị viên** | Nguyễn Minh Quân (`AD001`) | `admin@thanglong.edu.vn` | `Admin@123` |
| **Bạn đọc 1** | Lê Văn Hùng (`A45101`) | `sv01@thanglong.edu.vn` | `SinhVien@123` |
| **Bạn đọc 2** | Phạm Thu Thảo (`A45102`) | `sv02@thanglong.edu.vn` | `SinhVien@123` |

---

## 6.2. Kịch bản Demo Trực tiếp 5 Phút (End-to-End)

### Bước 1: Vai trò Bạn đọc (`sv01@thanglong.edu.vn` — Lê Văn Hùng)
1. Bấm nút đăng nhập nhanh **Bạn đọc 1**.
2. Vào **Kho sách & Tra cứu**, tìm `"Clean Architecture"` → thấy hiển thị `Hết trên kệ (0/1 bản)` → bấm **Đặt trước** để tạo phiếu đặt trước `PENDING`.
3. Vào **Mượn / Trả & Gia hạn**:
   - Tại phiếu `PM-2026-0001` (*Clean Code*, `renew_count = 0`), bấm **Gia hạn** → hệ thống cộng +7 ngày vào hạn trả và chuyển thành `1/2`.
   - Tại phiếu `PM-2026-0003` (*Design Patterns*, `renew_count = 2`), bấm **Gia hạn** → hệ thống chặn và báo *"Đã đạt giới hạn gia hạn tối đa 2 lần"*.

### Bước 2: Vai trò Thủ thư (`thuthu@thanglong.edu.vn` — Trần Thị Lan Anh)
1. Đăng xuất và bấm đăng nhập nhanh **Thủ thư**.
2. Vào **Tổng quan (Dashboard)**: trình bày 5 thẻ KPI, biểu đồ thể loại, danh sách **Cảnh báo phiếu quá hạn** (`PM-2026-0002`).
3. Vào **Mượn / Trả & Gia hạn**:
   - Bấm **Trả sách** tại phiếu quá hạn `PM-2026-0002` → mở **Modal xem trước phí phạt** hiển thị rõ hạn gốc, hạn hiệu lực sau tịnh tiến ngày nghỉ, số ngày trễ và số tiền phạt tự động → bấm **Hoàn tất trả sách**.
   - Bấm **Lập phiếu mượn**, chọn bạn đọc `A45102 — Phạm Thu Thảo` và một bản sao còn trên kệ → xác nhận tạo phiếu mới hạn +14 ngày.
4. Vào **Phí phạt quá hạn**: bấm **Thu phí** cho khoản phạt vừa sinh của Lê Văn Hùng → trạng thái chuyển sang `Đã thu`.

### Bước 3: Vai trò Quản trị viên (`admin@thanglong.edu.vn`)
1. Đăng nhập **Quản trị viên**, vào **Bạn đọc & Nhân sự** → giới thiệu danh sách tài khoản, chức năng cấp tài khoản mới và Khóa/Mở khóa tài khoản.

---

## 6.3. Bộ 10 Câu hỏi Vấn đáp Tủ từ Slide Học phần (Chương 1–9)

1. **Vì sao nhóm chọn tiến trình Lặp/Agile + TDD thay vì Thác nước?**
   → Vì yêu cầu thư viện (như luật miễn ngày lễ, chặn gia hạn khi có đặt trước) dễ thay đổi; Agile kết hợp TDD giúp phát hiện lỗi sớm thay vì dồn kiểm thử xuống cuối (như bài học sự cố Healthcare.gov Chương 2).
2. **Nếu nhà trường đổi CSDL từ SQLite sang SQL Server, những tệp nào phải sửa?**
   → Chỉ viết lại các lớp trong `src/server/repositories/` theo `interfaces.ts` (nguyên lý che giấu thông tin Parnas – Chương 6). Toàn bộ Domain, Service, Route và React UI giữ nguyên.
3. **Vì sao phải tách bảng `books` và `book_copies` trong ERD?**
   → Một đầu sách có nhiều bản sao vật lý với mã vạch, tình trạng (`GOOD`/`DAMAGED`/`LOST`) và trạng thái mượn khác nhau. Tách bảng giúp đạt chuẩn 3NF và truy vết từng cuốn chính xác.
4. **Sơ đồ Use Case khi nào mới dùng `<<include>>` và `<<extend>>`?**
   → Chỉ dùng khi thật cần: `<<include>>` cho bước bắt buộc (lập phiếu mượn phải xác thực đăng nhập), `<<extend>>` cho hành vi mở rộng có điều kiện (gia hạn khi chưa quá hạn / trả sách phát sinh thu phí phạt nếu trễ).
5. **Thế nào là mô-đun có kết dính cao (High Cohesion) và ghép nối lỏng (Low Coupling) trong dự án?**
   → `fineCalculator.ts` chỉ làm đúng một việc là tính phí phạt (High Cohesion); `LoanService` giao tiếp với DB qua interface `ILoanRepository` thay vì gọi thẳng SQLite (Low Coupling).
6. **Giải thích câu nói của Dijkstra: *"Kiểm thử cho thấy lỗi có mặt, không chứng minh lỗi vắng mặt"* bằng ví dụ trong dự án?**
   → Không thể kiểm thử mọi ngày trong năm, nên nhóm dùng kỹ thuật **Phân lớp tương đương & Giá trị biên** (`0, 1, 7, 8, 14, 15, 20, 21` ngày) để tối đa hóa khả năng phát hiện lỗi tại các điểm chuyển bậc.
7. **Chỉ ra minh chứng nhóm đã thực hiện TDD?**
   → Lịch sử Git có 3 commit nối tiếp rõ ràng: `8cf9ed4` (Red: 12 failed), `b12c001` (Green: 14 passed), `a6ad0e5` (Refactor: tách `FINE_POLICY` và `adjustDueDateForHolidays`, test vẫn pass 100%).
8. **Khi viết Unit Test cho `LoanService`, làm sao không chạm vào CSDL thật?**
   → Dùng Mock Repositories (`vi.fn()`) tiêm qua constructor của `LoanService` trong `tests/unit/loanService.test.ts` (Dependency Injection).
9. **Khi dùng AI hỗ trợ lập trình/sinh test, ai kiểm soát oracle (giá trị mong đợi)?**
   → Kỹ sư/thành viên nhóm phải đối chiếu đặc tả để làm oracle (Chương 9). Thực tế khi kiểm thử `2026-12-13` (Chủ nhật), nhóm đã phát hiện và hiệu chỉnh kỳ vọng dựa trên luật tịnh tiến ngày nghỉ thay vì tin mù quáng vào con số giả định ban đầu.
10. **Sau khi bàn giao `v1.0.0`, kế hoạch bảo trì theo Chương 8 gồm những loại nào?**
    → Bảo trì sửa lỗi (hotfix `PATCH`), thích nghi (đổi CSDL/SSO), hoàn thiện (`MINOR` thêm xuất Excel/gửi email nhắc hạn), và bảo trì phòng ngừa (refactoring giữ độ bao phủ test ≥ 80%).
