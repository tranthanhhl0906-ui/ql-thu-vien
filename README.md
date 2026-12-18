# QLThuVien — Hệ thống Quản lý Thư viện Web

Bài tập lớn học phần Công nghệ phần mềm (CSE1531). Node.js 24 + Express + TypeScript + SQLite (`node:sqlite`) ở backend, React 18 + Vite ở frontend.

Tài liệu đầy đủ (phân tích, use case, activity, CSDL, kiểm thử, kịch bản demo, slide): **[docs/README.md](docs/README.md)**.

## Chạy nhanh

Yêu cầu: Node.js >= 22.5 (khuyên dùng Node.js 24).

```powershell
npm install
Copy-Item .env.example .env   # rồi điền JWT_SECRET (chuỗi ngẫu nhiên dài)
npm run build                  # build giao diện React vào dist/client
npm run demo                   # nạp lại dữ liệu mẫu và khởi động máy chủ
```

Mở `http://localhost:3000`. Danh sách tài khoản mẫu xem tại [docs/README.md](docs/README.md#3-lệnh-chạy-nhanh).

## Lệnh thường dùng

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev:server` / `npm run dev:client` | Chạy backend (tsx watch) và frontend (Vite) ở chế độ phát triển |
| `npm start` | Chạy máy chủ với dữ liệu hiện có |
| `npm run seed` / `npm run seed:reset` | Nạp dữ liệu mẫu (khi CSDL trống) / xóa và nạp lại |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm test` / `npm run test:coverage` | Chạy toàn bộ test / kèm đo độ bao phủ |

## Cấu hình (`.env`)

| Biến | Ý nghĩa |
| --- | --- |
| `JWT_SECRET` | Khóa ký JWT. **Bắt buộc** khi triển khai; nếu bỏ trống, máy chủ dùng khóa ngẫu nhiên tạm thời và mọi phiên mất hiệu lực khi khởi động lại. |
| `PORT` | Cổng HTTP (mặc định `3000`). |
| `DB_PATH` | Đường dẫn file SQLite (mặc định `database/qlthuvien.db`). |
