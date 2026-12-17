# QLThuVien — Hệ thống Quản lý Thư viện Web

> **Bài tập lớn học phần Công nghệ phần mềm (CSE1531 / SE302)**  
> Kiến trúc 4 tầng (Che giấu thông tin Parnas) · CSDL SQLite chuẩn hóa 3NF (8 bảng) · Phát triển theo TDD · CI tự động với GitHub Actions.

---

## 1. Tài liệu Bảo vệ (6 phần đầy đủ)
- **Phần 1 — Phân tích đề tài, SRS, MoSCoW, RTM & AI Log:** [docs/01-phan-tich-de-tai.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/01-phan-tich-de-tai.md)
- **Phần 2 — Use Case Diagram & Đặc tả (Bảng 5.1):** [docs/02-usecase-diagram.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/02-usecase-diagram.md)
- **Phần 3 — Activity Diagram (Swimlane):** [docs/03-activity-diagram.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/03-activity-diagram.md)
- **Phần 4 — Kiến trúc 4 tầng & Cơ sở dữ liệu 3NF:** [docs/04-co-so-du-lieu.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/04-co-so-du-lieu.md)
- **Phần 5 — Kiểm thử (Hộp đen, TDD, Mock & Coverage):** [docs/05-kiem-thu.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/05-kiem-thu.md)
- **Phần 6 — Kịch bản Demo 5 phút & Câu hỏi Vấn đáp:** [docs/06-kich-ban-demo.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/06-kich-ban-demo.md)
- **Slide Thuyết trình HTML tương tác (15 slide offline):** [docs/presentation.html](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/docs/presentation.html)

---

## 2. Công nghệ sử dụng
- **Backend:** Node.js v24 + Express + TypeScript + `node:sqlite` + Zod + JWT + bcryptjs
- **Frontend:** React 18 + Vite 6 + Lucide Icons (phong cách Academic Editorial)
- **Kiểm thử & CI:** Vitest + `@vitest/coverage-v8` + Supertest + GitHub Actions

---

## 3. Lệnh chạy nhanh

```powershell
# Cài đặt gói phụ thuộc
npm install

# Khởi tạo / nạp lại dữ liệu mẫu SQLite
npm run seed

# Kiểm tra kiểu TypeScript & chạy toàn bộ 40 test + đo độ bao phủ
npm run typecheck
npm run test:coverage

# Build giao diện & chạy ứng dụng hoàn chỉnh tại http://localhost:3000
npm run build
npm start
```

### Tài khoản Demo (có sẵn nút đăng nhập nhanh 1-click)
- **Thủ thư:** `thuthu@thanglong.edu.vn` / `ThuThu@123`
- **Quản trị viên:** `admin@thanglong.edu.vn` / `Admin@123`
- **Bạn đọc 1:** `sv01@thanglong.edu.vn` / `SinhVien@123`
- **Bạn đọc 2:** `sv02@thanglong.edu.vn` / `SinhVien@123`
