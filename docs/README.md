# QLThuVien — Hệ thống Quản lý Thư viện Web (`v1.3.0`)

> **Bài tập lớn học phần Công nghệ phần mềm (CSE1531 / SE302)**  
> Kiến trúc 4 tầng (Che giấu thông tin Parnas, 0% SQLite ở Domain/Services) · CSDL SQLite chuẩn hóa 3NF nghiêm ngặt (**9 bảng**) · Giao dịch nguyên tử (`UnitOfWork`) · Phát triển theo TDD · CI tự động với GitHub Actions.

---

## 1. Tài liệu Bảo vệ (Đầy đủ Chuyên đề + Sơ đồ + Test Plan + Slide)
- **Bộ Slide thuyết trình PowerPoint (18 slide chuẩn bảo vệ):** [docs/QLThuVien-Bao-ve-BTL.pptx](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/QLThuVien-Bao-ve-BTL.pptx)
- **Bộ Slide thuyết trình HTML 18 trang (chạy offline trên trình duyệt):** [docs/presentation.html](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/presentation.html)
- **Nhật ký phiên bản & Lộ trình phát triển:** [docs/CHANGELOG.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/CHANGELOG.md)
- **1. Phân tích đề tài (SRS, MoSCoW, RTM, Agile+TDD, AI Log):** [docs/01-phan-tich-de-tai.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/01-phan-tich-de-tai.md) · [docs/01-phan-tich-de-tai.docx](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/01-phan-tich-de-tai.docx)
- **2. Use Case Diagram (4 Tác nhân · UC-00..UC-12) & Đặc tả Bảng 5.1:** [docs/02-usecase-diagram.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/02-usecase-diagram.md)
- **3. Activity Diagram (Swimlane 4 quy trình):** [docs/03-activity-diagram.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/03-activity-diagram.md) và thư mục nguồn [docs/diagrams/](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams)
- **4. Kiến trúc 4 tầng & Cơ sở dữ liệu 3NF (9 bảng):** [docs/04-co-so-du-lieu.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/04-co-so-du-lieu.md)
- **5. Kiểm thử (Hộp đen, TDD, Mock & Coverage):** [docs/05-kiem-thu.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/05-kiem-thu.md)
- **6. Kịch bản Demo 5 phút (4 tác nhân) & 15 câu hỏi vấn đáp:** [docs/06-kich-ban-demo.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/06-kich-ban-demo.md)
- **7. Master Test Plan & Đặc tả 111 Test Cases (`TC-001`..`TC-111`):** [docs/07-test-plan-va-100-testcase.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/07-test-plan-va-100-testcase.md)
- **8. Bảng Excel Kết quả chạy 111 Test Cases:** [docs/QLThuVien-TestPlan-100-TestCases.xlsx](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/QLThuVien-TestPlan-100-TestCases.xlsx)

---

## 2. Công nghệ & Quy mô Hiện tại (`v1.3.0`)
- **Backend:** Node.js v24 + Express + TypeScript + `node:sqlite` + Zod + JWT + bcryptjs (**9 nhóm Route**, **32 quyền RBAC** trên 4 tác nhân).
- **Frontend:** React 18 + Vite 6 + Lucide Icons (**8 màn hình**, thiết kế **Swiss Modernism 2.0** tại [design-system/qlthuvien/](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/design-system/qlthuvien/MASTER.md), giao diện đăng nhập học thuật mới không lộ mật khẩu, hiển thị ảnh bìa 2:3 + phân trang).
- **Dữ liệu mẫu (Seed):** **320 người dùng** (5 Admin `AD001..AD005`, 15 Thủ thư `TT001..TT015`, 300 Bạn đọc `A45101..A45400` — gồm 13 tài khoản `LOCKED`), **10 thể loại, 130 đầu sách (100% có ảnh bìa OpenLibrary + SVG fallback `/api/books/:id/cover.svg`), 350 bản sao (`TLU-BK-001..350`)**, **14 phiếu mượn**, **4 đặt trước**, **4 phí phạt**, **10 nhật ký**, **10 cấu hình `system_settings`**.
- **Kiểm thử & CI:** Vitest + `@vitest/coverage-v8` + Supertest + GitHub Actions (**13/13 file, 111/111 tests PASS**, **89.85% Statements**, **98.27% Functions**).

---

## 3. Lệnh chạy nhanh

```powershell
# Cài đặt gói phụ thuộc
npm install

# Khởi tạo dữ liệu mẫu SQLite (chỉ nạp khi CSDL đang trống)
npm run seed

# Xóa & nạp lại toàn bộ CSDL mẫu mới nhất theo ngày hiện tại
npm run seed:reset

# Kiểm tra kiểu TypeScript & chạy toàn bộ 111 test + đo độ bao phủ
npm run typecheck
npm run test:coverage

# Build giao diện React
npm run build

# Nạp lại dữ liệu mẫu mới nhất và khởi chạy ngay máy chủ Demo (khuyên dùng trước buổi bảo vệ)
npm run demo
```

Truy cập ứng dụng tại **`http://localhost:3000`** (nếu đã `npm run build` và muốn giữ dữ liệu hiện có, chạy `npm start`).

### Tài khoản Seed (320 tài khoản — Đăng nhập bằng Tên đăng nhập, Email hoặc Mã thẻ; không hardcode lên giao diện HTML/JS)
- **Quản trị viên (`AD001`..`AD005`, tổng 5 tài khoản):** `admin` (`AD001`), `admin02`..`admin05` (`@thanglong.edu.vn`)
- **Thủ thư (`TT001`..`TT015`, tổng 15 tài khoản):** `thuthu` (`TT001`), `thuthu02`..`thuthu15` (`@thanglong.edu.vn`)
- **Bạn đọc (`A45101`..`A45400`, tổng 300 tài khoản):** `sv01`..`sv15` và `sv016`..`sv300` (`@thanglong.edu.vn`); bạn đọc tự đăng ký qua `/api/auth/register` nhận mã thẻ tuần tự `BD-NNNN`:
  - `sv01` (`A45101`): đang mượn `PM-2026-0001` & quá hạn `PM-2026-0002`
  - `sv02` (`A45102`): chỉ có lịch sử trả, đủ điều kiện mượn mới
  - `sv08` (`A45108`): đang có phí phạt chưa thanh toán `UNPAID`
  - `sv15` (`A45115`) cùng `sv025..sv300` (bội số 25, tổng 13 tài khoản): trạng thái `LOCKED` — dùng kiểm chứng chặn đăng nhập `403`
