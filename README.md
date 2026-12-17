# QLThuVien — Hệ thống Quản lý Thư viện Web (`v1.1.0`)

> **Bài tập lớn học phần Công nghệ phần mềm (CSE1531 / SE302)**  
> Kiến trúc 4 tầng (Che giấu thông tin Parnas, tách biệt hoàn toàn Domain/Services khỏi SQLite) · CSDL SQLite chuẩn hóa 3NF nghiêm ngặt (8 bảng) · Giao dịch nguyên tử (`UnitOfWork`) · Phát triển theo TDD · CI tự động với GitHub Actions.

---

## 1. Tài liệu Bảo vệ (6 phần đầy đủ + PlantUML nguồn)
- **Tổng quan dự án & Lịch sử thay đổi:** [README.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/README.md) · [CHANGELOG.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/CHANGELOG.md)
- **Slide thuyết trình PowerPoint (16 slide chuẩn bảo vệ):** [docs/QLThuVien-Bao-ve-BTL.pptx](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/QLThuVien-Bao-ve-BTL.pptx)
- **Slide thuyết trình HTML 16 trang (chạy offline trên trình duyệt):** [docs/presentation.html](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/presentation.html)
- **1. Phân tích đề tài (SRS, MoSCoW, RTM, Agile+TDD, AI Log):** [docs/01-phan-tich-de-tai.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/01-phan-tich-de-tai.md)
- **2. Use Case Diagram (UC-00..UC-12) & 4 bảng đặc tả mẫu Bảng 5.1:** [docs/02-usecase-diagram.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/02-usecase-diagram.md)
- **3. Activity Diagram (Swimlane 4 quy trình):** [docs/03-activity-diagram.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/03-activity-diagram.md) và thư mục nguồn [docs/diagrams/](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/diagrams)
- **4. Kiến trúc 4 tầng & Cơ sở dữ liệu 3NF (8 bảng):** [docs/04-co-so-du-lieu.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/04-co-so-du-lieu.md)
- **5. Kiểm thử (Hộp đen, TDD, Mock & Coverage):** [docs/05-kiem-thu.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/05-kiem-thu.md)
- **6. Kịch bản Demo 5 phút & 12 câu hỏi vấn đáp:** [docs/06-kich-ban-demo.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/06-kich-ban-demo.md)

---

## 2. Công nghệ sử dụng
- **Backend:** Node.js v24 + Express + TypeScript + `node:sqlite` + Zod + JWT + bcryptjs
- **Frontend:** React 18 + Vite 6 + Lucide Icons (thiết kế **Swiss Modernism 2.0** qua skill [`ui-ux-pro-max`](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/.agents/skills/ui-ux-pro-max/SKILL.md) và bộ token tại [design-system/qlthuvien/](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/design-system/qlthuvien/MASTER.md))
- **Dữ liệu mẫu (Seed):** **20 người dùng** (2 Admin, 3 Thủ thư, 15 Bạn đọc — có tài khoản `sv15` ở trạng thái `LOCKED`), **12 đầu sách / 36 bản sao**, **14 phiếu mượn**, **4 đặt trước**, **4 phí phạt**, **10 nhật ký hệ thống**.
- **Kiểm thử & CI:** Vitest + `@vitest/coverage-v8` + Supertest + GitHub Actions (**60/60 tests PASS**, 86.45% Statements, 81.20% Branch)

---

## 3. Lệnh chạy nhanh

```powershell
# Cài đặt gói phụ thuộc
npm install

# Khởi tạo dữ liệu mẫu SQLite (chỉ nạp khi CSDL đang trống)
npm run seed

# Xóa & nạp lại toàn bộ CSDL mẫu mới nhất theo ngày hiện tại
npm run seed:reset

# Kiểm tra kiểu TypeScript & chạy toàn bộ 60 test + đo độ bao phủ
npm run typecheck
npm run test:coverage

# Build giao diện React
npm run build

# Nạp lại dữ liệu mẫu mới nhất và khởi chạy ngay máy chủ Demo (khuyên dùng trước buổi bảo vệ)
npm run demo
```

Truy cập ứng dụng tại **`http://localhost:3000`** (nếu đã chạy `npm run build` và muốn giữ nguyên dữ liệu hiện có, chạy `npm start`).

### Tài khoản Demo (có sẵn nút đăng nhập nhanh 1-click, tổng 20 tài khoản seed)
- **Thủ thư (`TT001`..`TT003`):** `thuthu@thanglong.edu.vn` / `ThuThu@123` (ngoài ra có `thuthu02`, `thuthu03@thanglong.edu.vn`)
- **Quản trị viên (`AD001`..`AD002`):** `admin@thanglong.edu.vn` / `Admin@123` (ngoài ra có `admin02@thanglong.edu.vn`)
- **Bạn đọc (`A45101`..`A45115`, mật khẩu `SinhVien@123`):**
  - `sv01@thanglong.edu.vn` (đang mượn `PM-2026-0001` & quá hạn `PM-2026-0002`)
  - `sv02@thanglong.edu.vn` (chỉ có lịch sử trả, đủ điều kiện mượn mới)
  - `sv08@thanglong.edu.vn` (đang có phí phạt chưa thanh toán `UNPAID`)
  - `sv15@thanglong.edu.vn` (tài khoản `LOCKED` — dùng kiểm chứng chặn đăng nhập 403)
