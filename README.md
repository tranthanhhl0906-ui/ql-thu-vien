# QLThuVien — Hệ thống Quản lý Thư viện Web (`v1.3.1`)

> **Bài tập lớn học phần Công nghệ phần mềm (CSE1531 / SE302)**  
> Kiến trúc 4 tầng theo nguyên lý che giấu thông tin Parnas (`0%` phụ thuộc SQLite ở tầng `domain/` và `services/`) · CSDL SQLite chuẩn hóa 3NF nghiêm ngặt (**9 bảng**) · Giao dịch nguyên tử (`UnitOfWork`) · Phân quyền 4 tác nhân (**32 quyền RBAC**) · Kiểm thử tự động (**14 file test / 128 tests**) · CI tự động (GitHub Actions) & sẵn sàng triển khai Render.

- **Công nghệ:** Node.js `>= 22.13.0` (khuyên dùng Node.js 24, ghim `.node-version` `22.14.0`), Express 4, TypeScript 5, `node:sqlite`, Zod, JWT, `bcryptjs` ở backend; React 18, Vite 6, Lucide Icons ở frontend; Vitest + `@vitest/coverage-v8` + Supertest cho kiểm thử.
- **Quy mô dữ liệu mẫu (Seed):** **320 tài khoản** (`5` Admin `AD001..AD005`, `15` Thủ thư `TT001..TT015`, `300` Bạn đọc `A45101..A45400` gồm `13` tài khoản `LOCKED`), **10 thể loại**, **130 đầu sách** (100% ảnh bìa OpenLibrary + SVG fallback offline), **350 bản sao vật lý** (`TLU-BK-001..350`), **14 phiếu mượn**, **4 đặt trước**, **4 phí phạt**, **10 nhật ký**, **10 tham số `system_settings`**.
- **Tài liệu bảo vệ đầy đủ (SRS, Use Case, Activity, CSDL, Kiểm thử, Kịch bản Demo, Slide):** **[docs/README.md](docs/README.md)**.

---

## 1. Cấu trúc thư mục toàn dự án

```text
BTLWEB/
├── .env.example                            # Mẫu biến môi trường (JWT_SECRET, PORT, HOST, DB_PATH)
├── .node-version                           # Ghim Node.js 22.14.0 cho Render
├── render.yaml                             # Blueprint cấu hình triển khai Web Service trên Render
├── package.json                            # Script npm & khai báo engines Node >= 22.13.0
├── tsconfig.json                           # Cấu hình biên dịch/kiểm tra kiểu TypeScript
├── vite.config.ts                          # Cấu hình Vite dev server, proxy /api & build dist/client
├── vitest.config.ts                        # Cấu hình Vitest & báo cáo độ bao phủ v8
├── .github/workflows/ci.yml                # Pipeline CI: typecheck, test:coverage, build
├── database/
│   ├── schema.sql                          # Lược đồ 9 bảng chuẩn hóa 3NF, ràng buộc & index
│   └── qlthuvien.db                        # File SQLite runtime (tạo tự động khi seed/chạy)
├── design-system/qlthuvien/                # Hệ thống thiết kế Swiss Modernism 2.0
│   ├── MASTER.md                           # Đặc tả quy chuẩn màu sắc, typography, spacing
│   ├── tokens.css / tokens.json            # Design tokens CSS & JSON
│   ├── preview.html                        # Bản xem trước design system
│   └── pages/dashboard.md                  # Đặc tả bố cục màn hình Dashboard
├── src/
│   ├── client/                             # Tầng 1: Giao diện React 18 (SPA)
│   │   ├── index.html                      # Entry HTML giao diện
│   │   ├── main.tsx                        # Khởi tạo React root
│   │   ├── App.tsx                         # Điều hướng chính, OPAC khách, topbar, thông báo & RBAC UI
│   │   ├── api.ts                          # HTTP client gắn JWT, xử lý sự kiện phiên hết hạn
│   │   ├── types.ts                        # Khai báo kiểu TypeScript dùng chung ở frontend
│   │   ├── styles.css                      # Hệ thống CSS & responsive Swiss Modernism 2.0
│   │   ├── components/
│   │   │   ├── Modal.tsx                   # Component hộp thoại tái sử dụng
│   │   │   └── ProfileModal.tsx            # Cập nhật hồ sơ cá nhân & đổi mật khẩu
│   │   └── pages/
│   │       ├── LoginPage.tsx               # Đăng nhập / Tự đăng ký thẻ bạn đọc
│   │       ├── DashboardPage.tsx           # Tổng quan KPI, thống kê, quá hạn, nhật ký & xuất CSV
│   │       ├── BooksPage.tsx               # Tra cứu OPAC, ảnh bìa 2:3, CRUD đầu sách & bản sao
│   │       ├── LoansPage.tsx               # Mượn Online 4 bước, cấp phiếu, quét mã nhanh & gia hạn
│   │       ├── ReservationsPage.tsx        # Hàng đợi đặt trước FIFO, giữ chỗ READY & cấp phiếu 1 chạm
│   │       ├── FinesPage.tsx               # Theo dõi phí phạt, thu/miễn phạt & in biên lai
│   │       ├── UsersPage.tsx               # Quản lý bạn đọc/nhân sự, gia hạn thẻ & ma trận RBAC
│   │       └── SettingsPage.tsx            # Cấu hình 10 tham số động, sao lưu & khôi phục JSON
│   └── server/                             # Backend Express + TypeScript (Tầng 2, 3, 4)
│       ├── index.ts                        # Điểm khởi chạy server (bind 0.0.0.0, nạp .env, seed & expire)
│       ├── app.ts                          # Lắp ráp DI, middleware, 9 nhóm route, static client & error handler
│       ├── paths.ts                        # Đường dẫn gốc dự án (SCHEMA_PATH, DEFAULT_DB_PATH, CLIENT_DIST_PATH)
│       ├── types/node-sqlite.d.ts          # Khai báo kiểu TypeScript bổ sung cho node:sqlite
│       ├── middleware/                     # Tầng 2: Xác thực, phân quyền & chống spam
│       │   ├── auth.ts                     # authenticate (JWT + token_version), requireRole, requirePermission
│       │   └── rateLimit.ts                # FailureLimiter (chống dò mật khẩu) & rateLimit (chống spam)
│       ├── routes/                         # Tầng 2: REST API Endpoints & Zod validation
│       │   ├── validators.ts               # Schema dùng chung (ID, ngày ISO, trạng thái, vai trò)
│       │   ├── authRoutes.ts               # /api/auth
│       │   ├── bookRoutes.ts               # /api/books
│       │   ├── loanRoutes.ts               # /api/loans
│       │   ├── reservationRoutes.ts        # /api/reservations
│       │   ├── fineRoutes.ts               # /api/fines
│       │   ├── userRoutes.ts               # /api/users
│       │   ├── reportRoutes.ts             # /api/reports
│       │   ├── settingsRoutes.ts           # /api/settings
│       │   └── notificationRoutes.ts       # /api/notifications
│       ├── domain/                         # Tầng 3: Luật nghiệp vụ thuần (0% SQLite)
│       │   ├── permissions.ts              # Danh mục 32 quyền & ma trận RBAC 3 vai trò đăng nhập
│       │   ├── loanPolicy.ts               # Kiểm tra điều kiện mượn (UC-11), hạn trả & gia hạn
│       │   ├── fineCalculator.ts           # Tính phạt lũy tiến 3 bậc, trần phạt, miễn CN & ngày lễ VN
│       │   ├── bookCoverSvg.ts             # Sinh ảnh bìa sách SVG offline theo thông tin đầu sách
│       │   ├── codeFormat.ts               # Chuẩn hóa mã phiếu PM-YYYY-NNNN, barcode, mã thẻ BD-NNNN
│       │   ├── dateUtils.ts                # Hàm xử lý & kiểm tra ngày ISO thực tế
│       │   └── errors.ts                   # Lớp AppError mang mã HTTP chuẩn
│       ├── services/                       # Tầng 3: Điều phối nghiệp vụ thuần (0% SQLite)
│       │   ├── authService.ts              # Đăng ký, đăng nhập bcrypt/JWT, hồ sơ & đổi mật khẩu
│       │   ├── bookService.ts              # Thể loại, đầu sách, bản sao vật lý & điều kiện tồn kho
│       │   ├── loanService.ts              # Mượn online/tại quầy, quick-issue, gia hạn, trả & tính phạt
│       │   ├── reservationService.ts       # Đặt trước FIFO, hủy giữ chỗ & lazy expiration
│       │   ├── reservationQueue.ts         # Điều phối releaseOrPromoteCopy() cho hàng đợi READY
│       │   ├── fineService.ts              # Danh sách, thu (PAID) & miễn (WAIVED) phí phạt
│       │   ├── userService.ts              # CRUD người dùng, đổi vai trò, khóa/mở, gia hạn thẻ & reset MK
│       │   ├── reportService.ts            # Tổng hợp KPI Dashboard & xuất CSV chống Formula Injection
│       │   ├── notificationService.ts      # Cảnh báo quá hạn/phạt (Bạn đọc) & điều hành (Thủ thư/Admin)
│       │   └── settingsService.ts          # Đọc/ghi system_settings, sao lưu & khôi phục JSON 9 bảng
│       └── repositories/                   # Tầng 4: Che giấu chi tiết truy cập CSDL
│           ├── interfaces.ts               # Giao diện trừu tượng các Repository & UnitOfWork
│           └── sqlite/
│               ├── db.ts                   # Mở SQLite, chạy schema.sql & auto-migrate DB cũ
│               ├── unitOfWork.ts           # Giao dịch nguyên tử SQLite (BEGIN IMMEDIATE / COMMIT / ROLLBACK)
│               ├── userRepo.ts             # Truy vấn bảng users
│               ├── bookRepo.ts             # Truy vấn bảng categories, books, book_copies
│               ├── loanRepo.ts             # Truy vấn bảng loans
│               ├── reservationRepo.ts      # Truy vấn bảng reservations
│               ├── fineRepo.ts             # Truy vấn bảng fines
│               ├── auditRepo.ts            # Truy vấn bảng audit_logs
│               ├── settingsRepo.ts         # Truy vấn bảng system_settings
│               ├── backupRepo.ts           # Đọc/ghi ảnh chụp toàn bộ 9 bảng cho backup/restore
│               ├── seed.ts                 # Nạp dữ liệu mẫu (320 users, 130 sách, 350 bản sao...)
│               └── seedCli.ts              # CLI cho npm run seed & npm run seed:reset
├── tests/
│   ├── unit/                               # Kiểm thử đơn vị (10 file)
│   │   ├── architecture.test.ts            # Đảm bảo domain/ & services/ 0% phụ thuộc SQLite
│   │   ├── authSecurity.test.ts            # Bảo mật bcrypt, chống lộ mật khẩu, xác thực đăng nhập
│   │   ├── bookReportService.test.ts       # Nghiệp vụ sách, bản sao & báo cáo
│   │   ├── codeFormat.test.ts              # Định dạng mã phiếu, mã vạch, mã thẻ
│   │   ├── fineCalculator.test.ts          # Phạt lũy tiến, ngày lễ VN, Chủ nhật & trần phạt
│   │   ├── fineUserService.test.ts         # Nghiệp vụ phí phạt, phân quyền & người dùng
│   │   ├── loanPolicy.test.ts              # Điều kiện mượn UC-11 & quy tắc gia hạn
│   │   ├── loanService.test.ts             # Luồng mượn, trả, gia hạn & nhánh lỗi
│   │   ├── permissions.test.ts             # Ma trận quyền RBAC 32 quyền
│   │   └── reservationService.test.ts      # Đặt trước, giữ chỗ & hết hạn hàng đợi
│   └── integration/                        # Kiểm thử tích hợp API & Transaction (4 file)
│       ├── api.test.ts                     # E2E API, RBAC, phân quyền động & dữ liệu 300 user
│       ├── bugfixes.test.ts                # 17 test hồi quy bảo mật, ngày giờ, restore & DAMAGED (v1.3.1)
│       ├── extendedFeatures.test.ts        # 11 test 4 vai trò, mượn online, thẻ, giá bìa & thông báo
│       └── unitOfWork.test.ts              # Rollback nguyên tử khi phát sinh ngoại lệ trong transaction
└── docs/                                   # Hồ sơ bảo vệ BTL (18 tài liệu, sơ đồ, Excel & Slide)
    ├── README.md                           # Mục lục tài liệu bảo vệ & tài khoản mẫu
    ├── CHANGELOG.md                        # Lịch sử phiên bản (tới v1.3.1)
    ├── 01-phan-tich-de-tai.md / .docx      # Phân tích đề tài, SRS, MoSCoW & RTM
    ├── 02-usecase-diagram.md               # Sơ đồ Use Case & đặc tả UC-00..UC-12
    ├── 03-activity-diagram.md              # 4 sơ đồ Activity Swimlane
    ├── 04-co-so-du-lieu.md                 # Kiến trúc 4 tầng, ERD & từ điển 9 bảng 3NF
    ├── 05-kiem-thu.md                      # Chiến lược kiểm thử, TDD & độ bao phủ
    ├── 06-kich-ban-demo.md                 # Kịch bản demo 5 phút & 15 câu hỏi hội đồng
    ├── 07-test-plan-va-100-testcase.md     # Test Plan & đặc tả 111 test case
    ├── QLThuVien-TestPlan-100-TestCases.xlsx # Báo cáo Excel kết quả chạy 111 test case
    ├── QLThuVien-Bao-ve-BTL.pptx           # Slide thuyết trình PowerPoint (18 slide)
    ├── presentation.html                   # Slide thuyết trình HTML offline (18 trang)
    └── diagrams/                           # Mã nguồn PlantUML (.puml) các sơ đồ UML
```

---

## 2. Danh sách Chức năng & Vị trí Mã nguồn Chi tiết

Mỗi chức năng dưới đây được đối chiếu xuyên suốt cả 4 tầng kiến trúc (**Giao diện → API/Route → Service/Domain → Repository/CSDL**) và **Kiểm thử**.

### 2.1. Cổng Tra cứu Kho sách Công khai (OPAC — Khách chưa đăng nhập)
- **Chức năng chi tiết:** Xem thống kê kho sách nổi bật & quy định mượn cơ bản trên trang chủ công khai; tìm kiếm theo tên sách, tác giả, ISBN; lọc theo thể loại; phân trang danh sách; xem chi tiết bản sao vật lý, tình trạng và vị trí kệ; hiển thị ảnh bìa OpenLibrary kèm SVG fallback offline khi không tải được ảnh; chặn gửi yêu cầu mượn khi chưa đăng nhập (`401`).
- **Frontend (UI):** [src/client/App.tsx](src/client/App.tsx) (chế độ `guestMode`), [src/client/pages/BooksPage.tsx](src/client/pages/BooksPage.tsx).
- **API Endpoints & Route:** `GET /api/books/public-highlights`, `GET /api/books`, `GET /api/books/categories`, `GET /api/books/:id`, `GET /api/books/:id/cover.svg` — [src/server/routes/bookRoutes.ts](src/server/routes/bookRoutes.ts).
- **Service & Domain Logic:** [src/server/services/bookService.ts](src/server/services/bookService.ts), [src/server/services/reportService.ts](src/server/services/reportService.ts), [src/server/domain/bookCoverSvg.ts](src/server/domain/bookCoverSvg.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/bookRepo.ts](src/server/repositories/sqlite/bookRepo.ts) — bảng `categories`, `books`, `book_copies` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/bookReportService.test.ts](tests/unit/bookReportService.test.ts), [tests/integration/extendedFeatures.test.ts](tests/integration/extendedFeatures.test.ts).

### 2.2. Đăng ký, Đăng nhập, Bảo mật Phiên & Hồ sơ Cá nhân (`UC-00`)
- **Chức năng chi tiết:** Tự đăng ký tài khoản bạn đọc và cấp mã thẻ tuần tự `BD-NNNN`; đăng nhập bằng `username`, `email` hoặc `member_code`; băm mật khẩu một chiều bằng `bcryptjs` và không bao giờ trả `password_hash` ra API/HTML; xác minh mật khẩu trước khi báo khóa tài khoản để chống lộ trạng thái; JWT kèm `token_version` tự thu hồi mọi phiên cũ khi đổi hoặc đặt lại mật khẩu; chống dò mật khẩu bằng `FailureLimiter` (`5` lần sai / `15` phút theo cặp IP + tài khoản) và chống spam đăng ký bằng `rateLimit` (`10` lượt / giờ / IP); cập nhật họ tên/SĐT cá nhân và đổi mật khẩu; frontend tự đưa về màn hình đăng nhập khi token hết hạn hoặc bị thu hồi.
- **Frontend (UI):** [src/client/pages/LoginPage.tsx](src/client/pages/LoginPage.tsx), [src/client/components/ProfileModal.tsx](src/client/components/ProfileModal.tsx), [src/client/api.ts](src/client/api.ts), [src/client/App.tsx](src/client/App.tsx).
- **API Endpoints & Route / Middleware:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/change-password` — [src/server/routes/authRoutes.ts](src/server/routes/authRoutes.ts), [src/server/middleware/auth.ts](src/server/middleware/auth.ts), [src/server/middleware/rateLimit.ts](src/server/middleware/rateLimit.ts).
- **Service & Domain Logic:** [src/server/services/authService.ts](src/server/services/authService.ts), [src/server/domain/codeFormat.ts](src/server/domain/codeFormat.ts), [src/server/domain/errors.ts](src/server/domain/errors.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/userRepo.ts](src/server/repositories/sqlite/userRepo.ts), [src/server/repositories/sqlite/auditRepo.ts](src/server/repositories/sqlite/auditRepo.ts) — bảng `users`, `audit_logs` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/authSecurity.test.ts](tests/unit/authSecurity.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts), [tests/integration/bugfixes.test.ts](tests/integration/bugfixes.test.ts), [tests/integration/extendedFeatures.test.ts](tests/integration/extendedFeatures.test.ts).

### 2.3. Phân quyền 4 Tác nhân & Ma trận 32 Quyền RBAC
- **Chức năng chi tiết:** Tách bạch 4 tác nhân: **Khách** (tra cứu OPAC & đăng ký), **Bạn đọc (`READER` — 7 quyền)**, **Thủ thư (`LIBRARIAN` — 24 quyền)**, **Quản trị viên (`ADMIN` — 32 quyền)**; kiểm soát 2 lớp ở cả giao diện (ẩn/hiện tab, nút thao tác) lẫn backend (`requireRole`, `requirePermission` kiểm tra lại vai trò & trạng thái trực tiếp từ CSDL nên đổi vai trò/khóa tài khoản có hiệu lực tức thời); cung cấp ma trận quyền trực quan cho người dùng xem.
- **Frontend (UI):** [src/client/App.tsx](src/client/App.tsx) (lọc điều hướng theo vai trò), [src/client/pages/UsersPage.tsx](src/client/pages/UsersPage.tsx) (hiển thị ma trận RBAC & giới hạn quyền thao tác).
- **API Endpoints & Route / Middleware:** `GET /api/auth/permissions` — [src/server/routes/authRoutes.ts](src/server/routes/authRoutes.ts), [src/server/middleware/auth.ts](src/server/middleware/auth.ts) (`authenticate`, `requireRole`, `requirePermission`).
- **Service & Domain Logic:** [src/server/domain/permissions.ts](src/server/domain/permissions.ts) (`PERMISSION_CATALOG`, `ROLE_PERMISSIONS`, `getRolePermissionMatrix`, `hasPermission`).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/userRepo.ts](src/server/repositories/sqlite/userRepo.ts) — cột `role`, `status`, `token_version` trong bảng `users` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/permissions.test.ts](tests/unit/permissions.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts).

### 2.4. Quản lý Thể loại, Đầu sách & Tồn kho Bản sao Vật lý (`UC-01`, `UC-08`)
- **Chức năng chi tiết:** Thêm thể loại mới; thêm/sửa thông tin đầu sách (ISBN, tên sách, tác giả, NXB, năm XB, vị trí kệ, `cover_url`, giá bìa `cover_price`, số bản sao khởi tạo); xóa đầu sách chưa phát sinh giao dịch (chỉ `ADMIN`); thêm bản sao vật lý theo mã vạch `TLU-BK-NNN`; tách bạch tình trạng vật lý `condition` (`NEW`, `GOOD`, `FAIR`, `DAMAGED` — bản sao `DAMAGED` không được tính khả dụng, không cho mượn và không gán đặt trước cho tới khi sửa) khỏi trạng thái lưu thông `status` (`AVAILABLE`, `BORROWED`, `RESERVED`, `LOST`, `DISPOSED` thanh lý).
- **Frontend (UI):** [src/client/pages/BooksPage.tsx](src/client/pages/BooksPage.tsx).
- **API Endpoints & Route:** `POST /api/books/categories`, `POST /api/books`, `PATCH /api/books/:id`, `DELETE /api/books/:id`, `POST /api/books/:id/copies`, `PATCH /api/books/copies/:copyId` — [src/server/routes/bookRoutes.ts](src/server/routes/bookRoutes.ts).
- **Service & Domain Logic:** [src/server/services/bookService.ts](src/server/services/bookService.ts), [src/server/domain/codeFormat.ts](src/server/domain/codeFormat.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/bookRepo.ts](src/server/repositories/sqlite/bookRepo.ts), [src/server/repositories/sqlite/reservationRepo.ts](src/server/repositories/sqlite/reservationRepo.ts), [src/server/repositories/sqlite/auditRepo.ts](src/server/repositories/sqlite/auditRepo.ts) — bảng `categories`, `books`, `book_copies`, `audit_logs` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/bookReportService.test.ts](tests/unit/bookReportService.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts), [tests/integration/bugfixes.test.ts](tests/integration/bugfixes.test.ts).

### 2.5. Mượn sách Online 4 bước, Cấp phiếu tại quầy, Quét mã nhanh & Gia hạn (`UC-03`, `UC-05`, `UC-11`)
- **Chức năng chi tiết:**
  - *Mượn Online 4 bước:* Độc giả gửi yêu cầu (`REQUESTED`, giữ tạm bản sao); tự động hủy sau `3` ngày nếu chưa được duyệt (`expireStaleRequests`); hủy/từ chối (`REJECTED`, hoàn kho); Thủ thư kiểm tra lại hạn thẻ/nợ phạt/quá hạn rồi duyệt cấp sách (`ACTIVE`).
  - *Cấp phiếu tại quầy & Quét mã nhanh:* Cấp phiếu trực tiếp hoặc quét nhanh qua `quick-issue` bằng mã thẻ/username + mã vạch bản sao; sinh mã phiếu tuần tự `PM-YYYY-NNNN` trong transaction `UnitOfWork`; kiểm tra đầy đủ điều kiện mượn `UC-11` (thẻ `ACTIVE` còn hạn, chưa vượt hạn mức sách, không nợ phạt/quá hạn, bản sao sẵn sàng và không giữ cho người khác).
  - *Gia hạn trực tuyến:* Gia hạn phiếu `ACTIVE` theo ngày máy chủ (bỏ qua ngày client gửi lên để chống vượt kiểm tra quá hạn), kiểm tra chưa quá hạn, chưa vượt `max_renew_count` (đọc từ `system_settings`) và không có đặt trước đang chờ.
- **Frontend (UI):** [src/client/pages/LoansPage.tsx](src/client/pages/LoansPage.tsx) (tab phiếu mượn, yêu cầu Online & quầy quét mã nhanh), [src/client/pages/BooksPage.tsx](src/client/pages/BooksPage.tsx) (nút yêu cầu mượn Online).
- **API Endpoints & Route:** `GET /api/loans`, `POST /api/loans`, `POST /api/loans/quick-issue`, `POST /api/loans/request`, `POST /api/loans/:id/approve`, `POST /api/loans/:id/reject`, `POST /api/loans/:id/renew` — [src/server/routes/loanRoutes.ts](src/server/routes/loanRoutes.ts).
- **Service & Domain Logic:** [src/server/services/loanService.ts](src/server/services/loanService.ts), [src/server/services/reservationQueue.ts](src/server/services/reservationQueue.ts), [src/server/domain/loanPolicy.ts](src/server/domain/loanPolicy.ts), [src/server/domain/codeFormat.ts](src/server/domain/codeFormat.ts), [src/server/domain/dateUtils.ts](src/server/domain/dateUtils.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/loanRepo.ts](src/server/repositories/sqlite/loanRepo.ts), [src/server/repositories/sqlite/bookRepo.ts](src/server/repositories/sqlite/bookRepo.ts), [src/server/repositories/sqlite/userRepo.ts](src/server/repositories/sqlite/userRepo.ts), [src/server/repositories/sqlite/unitOfWork.ts](src/server/repositories/sqlite/unitOfWork.ts) — bảng `loans`, `book_copies`, `reservations`, `users`, `audit_logs` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/loanPolicy.test.ts](tests/unit/loanPolicy.test.ts), [tests/unit/loanService.test.ts](tests/unit/loanService.test.ts), [tests/integration/extendedFeatures.test.ts](tests/integration/extendedFeatures.test.ts), [tests/integration/bugfixes.test.ts](tests/integration/bugfixes.test.ts), [tests/integration/unitOfWork.test.ts](tests/integration/unitOfWork.test.ts).

### 2.6. Trả sách, Tính phạt Lũy tiến / Đền bù Giá bìa & Thu/Miễn Phí phạt (`UC-04`, `UC-06`, `UC-07`, `UC-12`)
- **Chức năng chi tiết:** Xem trước tiền phạt theo mã phiếu (`return-preview`) hoặc quét mã vạch (`scan-return-preview`); tính phạt trễ hạn lũy tiến 3 bậc (`5.000đ` / `10.000đ` / `15.000đ` mỗi ngày, trần `200.000đ`, tự động tịnh tiến miễn Chủ nhật và ngày lễ Việt Nam); lập bồi thường hư hỏng/mất sách theo `% cover_price` (mất sách đánh dấu `LOST`, không hoàn kho); xác nhận trả sách trong một transaction nguyên tử và tự điều phối bản sao cho người đặt trước kế tiếp nếu có; thu phí (`PAID`), miễn phí (`WAIVED`) và in biên lai thu tiền phạt trực tiếp từ giao diện.
- **Frontend (UI):** [src/client/pages/LoansPage.tsx](src/client/pages/LoansPage.tsx) (xem trước & xác nhận trả sách/quét mã), [src/client/pages/FinesPage.tsx](src/client/pages/FinesPage.tsx) (danh sách, thu/miễn phạt & in biên lai).
- **API Endpoints & Route:** `GET /api/loans/:id/return-preview`, `GET /api/loans/scan-return-preview`, `POST /api/loans/:id/return` ([src/server/routes/loanRoutes.ts](src/server/routes/loanRoutes.ts)); `GET /api/fines`, `POST /api/fines/:id/pay`, `POST /api/fines/:id/waive` ([src/server/routes/fineRoutes.ts](src/server/routes/fineRoutes.ts)).
- **Service & Domain Logic:** [src/server/services/loanService.ts](src/server/services/loanService.ts), [src/server/services/fineService.ts](src/server/services/fineService.ts), [src/server/domain/fineCalculator.ts](src/server/domain/fineCalculator.ts), [src/server/domain/dateUtils.ts](src/server/domain/dateUtils.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/fineRepo.ts](src/server/repositories/sqlite/fineRepo.ts), [src/server/repositories/sqlite/loanRepo.ts](src/server/repositories/sqlite/loanRepo.ts), [src/server/repositories/sqlite/bookRepo.ts](src/server/repositories/sqlite/bookRepo.ts), [src/server/repositories/sqlite/unitOfWork.ts](src/server/repositories/sqlite/unitOfWork.ts) — bảng `fines` (chuẩn 3NF, không lưu trùng `reader_id`), `loans`, `book_copies`, `reservations`, `audit_logs` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/fineCalculator.test.ts](tests/unit/fineCalculator.test.ts), [tests/unit/fineUserService.test.ts](tests/unit/fineUserService.test.ts), [tests/unit/loanService.test.ts](tests/unit/loanService.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts), [tests/integration/bugfixes.test.ts](tests/integration/bugfixes.test.ts).

### 2.7. Đặt trước Sách FIFO & Tự động Hết hạn Giữ chỗ (`UC-02`)
- **Chức năng chi tiết:** Chỉ bạn đọc đang `ACTIVE`, thẻ còn hạn và không nợ phạt được đặt trước khi đầu sách hết bản sao khả dụng (`available_copies = 0`); theo dõi vị trí xếp hàng (`queue_position`) và mã bản sao đang giữ (`held_barcode`); phiếu `PENDING` có hiệu lực `30` ngày, khi có sách trả về hệ thống chuyển sang `READY` và giữ chỗ `3` ngày (cấu hình được trong `system_settings`); hỗ trợ cấp phiếu 1 chạm từ `READY` (`FULFILLED`); cơ chế **Lazy Expiration** (`expireStaleReservations` chạy khi khởi động và trước mỗi request `/api`) tự chuyển phiếu quá hạn sang `EXPIRED` và gọi `releaseOrPromoteCopy()` nhường bản sao cho người kế tiếp hoặc hoàn về `AVAILABLE`.
- **Frontend (UI):** [src/client/pages/ReservationsPage.tsx](src/client/pages/ReservationsPage.tsx), [src/client/pages/BooksPage.tsx](src/client/pages/BooksPage.tsx) (nút đặt trước khi hết sách).
- **API Endpoints & Route:** `GET /api/reservations`, `POST /api/reservations`, `POST /api/reservations/:id/cancel` — [src/server/routes/reservationRoutes.ts](src/server/routes/reservationRoutes.ts).
- **Service & Domain Logic:** [src/server/services/reservationService.ts](src/server/services/reservationService.ts), [src/server/services/reservationQueue.ts](src/server/services/reservationQueue.ts), [src/server/app.ts](src/server/app.ts) (middleware lazy expiration).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/reservationRepo.ts](src/server/repositories/sqlite/reservationRepo.ts), [src/server/repositories/sqlite/bookRepo.ts](src/server/repositories/sqlite/bookRepo.ts), [src/server/repositories/sqlite/unitOfWork.ts](src/server/repositories/sqlite/unitOfWork.ts) — bảng `reservations`, `book_copies`, `audit_logs` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/reservationService.test.ts](tests/unit/reservationService.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts), [tests/integration/extendedFeatures.test.ts](tests/integration/extendedFeatures.test.ts), [tests/integration/bugfixes.test.ts](tests/integration/bugfixes.test.ts).

### 2.8. Quản lý Bạn đọc, Thẻ thư viện & Nhân sự (`UC-10`)
- **Chức năng chi tiết:** Tìm kiếm và lọc danh sách 320 tài khoản theo vai trò; gia hạn thẻ bạn đọc (`card_expires_at`, mặc định `+365` ngày, cho phép tùy chỉnh `30..1825` ngày); quản trị viên tạo tài khoản, sửa thông tin, đổi vai trò (có hiệu lực ngay trên JWT), khóa/mở khóa tài khoản (`ACTIVE` / `LOCKED`) và đặt lại mật khẩu (tự tăng `token_version` để thu hồi phiên cũ).
- **Frontend (UI):** [src/client/pages/UsersPage.tsx](src/client/pages/UsersPage.tsx).
- **API Endpoints & Route:** `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id`, `PATCH /api/users/:id/status`, `POST /api/users/:id/renew-card`, `POST /api/users/:id/reset-password` — [src/server/routes/userRoutes.ts](src/server/routes/userRoutes.ts).
- **Service & Domain Logic:** [src/server/services/userService.ts](src/server/services/userService.ts), [src/server/domain/permissions.ts](src/server/domain/permissions.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/userRepo.ts](src/server/repositories/sqlite/userRepo.ts), [src/server/repositories/sqlite/auditRepo.ts](src/server/repositories/sqlite/auditRepo.ts) — bảng `users`, `audit_logs` ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/unit/fineUserService.test.ts](tests/unit/fineUserService.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts), [tests/integration/extendedFeatures.test.ts](tests/integration/extendedFeatures.test.ts).

### 2.9. Dashboard Thống kê, Xuất Báo cáo CSV & Trung tâm Thông báo (`UC-09`)
- **Chức năng chi tiết:** Hiển thị KPI tổng hợp thư viện (đầu sách, bản sao, đang mượn, quá hạn, đặt trước, tổng phí phạt), thống kê phân bổ theo thể loại, top đầu sách mượn nhiều, danh sách phiếu quá hạn và nhật ký hoạt động gần đây (`audit_logs`); xuất báo cáo CSV có xử lý chống **CSV Formula Injection**; chuông thông báo trên thanh topbar cảnh báo phiếu sắp/đã quá hạn, nợ phạt, sách đặt trước `READY` cho Bạn đọc và các mục cần xử lý điều hành cho Thủ thư/Admin (bấm chuyển thẳng tới tab liên quan).
- **Frontend (UI):** [src/client/pages/DashboardPage.tsx](src/client/pages/DashboardPage.tsx) (bảng điều khiển & nút xuất CSV), [src/client/App.tsx](src/client/App.tsx) (chuông thông báo trên topbar).
- **API Endpoints & Route:** `GET /api/reports/summary`, `GET /api/reports/export-csv` ([src/server/routes/reportRoutes.ts](src/server/routes/reportRoutes.ts)); `GET /api/notifications` ([src/server/routes/notificationRoutes.ts](src/server/routes/notificationRoutes.ts)).
- **Service & Domain Logic:** [src/server/services/reportService.ts](src/server/services/reportService.ts), [src/server/services/notificationService.ts](src/server/services/notificationService.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/bookRepo.ts](src/server/repositories/sqlite/bookRepo.ts), [src/server/repositories/sqlite/loanRepo.ts](src/server/repositories/sqlite/loanRepo.ts), [src/server/repositories/sqlite/reservationRepo.ts](src/server/repositories/sqlite/reservationRepo.ts), [src/server/repositories/sqlite/fineRepo.ts](src/server/repositories/sqlite/fineRepo.ts), [src/server/repositories/sqlite/auditRepo.ts](src/server/repositories/sqlite/auditRepo.ts) — đọc tổng hợp từ `books`, `book_copies`, `loans`, `reservations`, `fines`, `audit_logs`.
- **Kiểm thử:** [tests/unit/bookReportService.test.ts](tests/unit/bookReportService.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts), [tests/integration/extendedFeatures.test.ts](tests/integration/extendedFeatures.test.ts).

### 2.10. Cấu hình Quy định Động, Sao lưu & Khôi phục Toàn bộ CSDL (Admin)
- **Chức năng chi tiết:** Quản trị viên chỉnh sửa trực tiếp **10 tham số nghiệp vụ** (`max_active_loans`, `default_loan_days`, `renew_extra_days`, `max_renew_count`, `reservation_hold_days`, `fine_tier1_rate`, `fine_tier2_rate`, `fine_tier3_rate`, `max_fine_cap`, `lost_compensation_pct`) có hiệu lực ngay mà không cần khởi động lại server; xuất file sao lưu JSON đầy đủ 9 bảng (`format_version: 2`); khôi phục dữ liệu từ file JSON trong 1 transaction nguyên tử (kiểm tra cấu trúc hợp lệ trước khi ghi đè, giữ nguyên mật khẩu đã băm và thu hồi toàn bộ phiên đăng nhập cũ).
- **Frontend (UI):** [src/client/pages/SettingsPage.tsx](src/client/pages/SettingsPage.tsx).
- **API Endpoints & Route:** `GET /api/settings`, `PUT /api/settings`, `GET /api/settings/backup`, `POST /api/settings/restore` (giới hạn payload `25mb` trong [src/server/app.ts](src/server/app.ts)) — [src/server/routes/settingsRoutes.ts](src/server/routes/settingsRoutes.ts).
- **Service & Domain Logic:** [src/server/services/settingsService.ts](src/server/services/settingsService.ts).
- **Repository & Bảng CSDL:** [src/server/repositories/sqlite/settingsRepo.ts](src/server/repositories/sqlite/settingsRepo.ts), [src/server/repositories/sqlite/backupRepo.ts](src/server/repositories/sqlite/backupRepo.ts), [src/server/repositories/sqlite/unitOfWork.ts](src/server/repositories/sqlite/unitOfWork.ts) — bảng `system_settings` và toàn bộ 9 bảng khi backup/restore ([database/schema.sql](database/schema.sql)).
- **Kiểm thử:** [tests/integration/extendedFeatures.test.ts](tests/integration/extendedFeatures.test.ts), [tests/integration/bugfixes.test.ts](tests/integration/bugfixes.test.ts).

---

## 3. Bảng Tra cứu Nhanh Tệp Hạ tầng, CSDL, Kiểm thử & Triển khai

| Thành phần | Vị trí tệp | Vai trò |
| --- | --- | --- |
| Khởi chạy máy chủ | [src/server/index.ts](src/server/index.ts) | Nạp `.env`, cảnh báo nếu thiếu `JWT_SECRET`, mở SQLite, seed tự động khi DB trống, expire đặt trước quá hạn và lắng nghe trên `0.0.0.0:${PORT}` |
| Lắp ráp Express & DI | [src/server/app.ts](src/server/app.ts) | Cấu hình `trust proxy = 1`, giới hạn JSON, gắn 9 nhóm route, `/api/health`, JSON `404` cho `/api/*`, phục vụ `dist/client` (fallback JSON tại `/` nếu chưa build) và error handler tập trung |
| Đường dẫn gốc dự án | [src/server/paths.ts](src/server/paths.ts) | Tính `SCHEMA_PATH`, `DEFAULT_DB_PATH`, `CLIENT_DIST_PATH` độc lập với thư mục chạy lệnh (`cwd`) |
| Kiểm tra đầu vào chung | [src/server/routes/validators.ts](src/server/routes/validators.ts) | Zod schemas kiểm tra ID dương, ngày lịch thực ISO, enum trạng thái & vai trò |
| Lược đồ CSDL 3NF | [database/schema.sql](database/schema.sql) | Khai báo 9 bảng: `users`, `categories`, `books`, `book_copies`, `loans`, `reservations`, `fines`, `audit_logs`, `system_settings` |
| Khởi tạo & nâng cấp DB | [src/server/repositories/sqlite/db.ts](src/server/repositories/sqlite/db.ts) | Bật `PRAGMA foreign_keys = ON`, chạy `schema.sql`, tự động migrate các DB phiên bản cũ |
| Transaction nguyên tử | [src/server/repositories/sqlite/unitOfWork.ts](src/server/repositories/sqlite/unitOfWork.ts) | Thực thi nhiều thao tác ghi SQLite theo cơ chế `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK` |
| Giao diện trừu tượng | [src/server/repositories/interfaces.ts](src/server/repositories/interfaces.ts) | Interfaces cho toàn bộ Repository & `IUnitOfWork` (giúp thay thế CSDL không ảnh hưởng tầng `services/`) |
| Dữ liệu mẫu & CLI | [src/server/repositories/sqlite/seed.ts](src/server/repositories/sqlite/seed.ts), [src/server/repositories/sqlite/seedCli.ts](src/server/repositories/sqlite/seedCli.ts) | Nạp 320 tài khoản, 10 thể loại, 130 đầu sách (100% ảnh bìa), 350 bản sao và dữ liệu nghiệp vụ mẫu |
| Kiểm thử kiến trúc Parnas | [tests/unit/architecture.test.ts](tests/unit/architecture.test.ts) | Tự động quét đảm bảo `domain/` và `services/` không import SQLite |
| CI/CD & Triển khai | [.github/workflows/ci.yml](.github/workflows/ci.yml), [render.yaml](render.yaml), [.node-version](.node-version) | Tự động chạy `typecheck`, `test:coverage`, `build` trên GitHub Actions và cấu hình deploy Render Free |
| Thiết kế giao diện | [design-system/qlthuvien/MASTER.md](design-system/qlthuvien/MASTER.md), [src/client/styles.css](src/client/styles.css) | Token màu sắc, typography & layout responsive chuẩn Swiss Modernism 2.0 |

---

## 4. Cài đặt, Chạy nhanh & Cấu hình

### Chạy nhanh trên máy local
Yêu cầu: **Node.js `>= 22.13.0`** (khuyên dùng Node.js 24).

```powershell
npm install
Copy-Item .env.example .env    # rồi điền JWT_SECRET (chuỗi ngẫu nhiên dài)
npm run build                  # build giao diện React vào dist/client
npm run demo                   # nạp lại dữ liệu mẫu và khởi động máy chủ
```

Truy cập ứng dụng tại **`http://localhost:3000`**.

### Các lệnh `npm` thường dùng

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev:server` | Chạy backend Express (`tsx watch`) ở chế độ phát triển |
| `npm run dev:client` | Chạy frontend Vite dev server (`http://localhost:5173`, proxy `/api` về cổng `3000`) |
| `npm run build` | Build giao diện React production vào `dist/client` |
| `npm start` | Chạy máy chủ production với dữ liệu SQLite hiện có |
| `npm run seed` / `npm run seed:reset` | Nạp dữ liệu mẫu (khi CSDL trống) / xóa và nạp lại toàn bộ theo ngày hiện tại |
| `npm run demo` | Nạp lại dữ liệu mẫu mới nhất và khởi chạy ngay máy chủ Demo |
| `npm run typecheck` | Kiểm tra kiểu TypeScript (`tsc --noEmit`) |
| `npm test` / `npm run test:coverage` | Chạy toàn bộ 14 file test (128 test case) / kèm báo cáo độ bao phủ `v8` |

### Biến môi trường (`.env`)
Xem mẫu tại [.env.example](.env.example).

| Biến | Ý nghĩa |
| --- | --- |
| `JWT_SECRET` | Khóa ký JWT. **Bắt buộc** khi triển khai; nếu bỏ trống, máy chủ dùng khóa ngẫu nhiên tạm thời và mọi phiên mất hiệu lực khi khởi động lại. |
| `PORT` | Cổng HTTP (mặc định `3000`). |
| `HOST` | Địa chỉ lắng nghe (mặc định `0.0.0.0` để tương thích Render/container). |
| `DB_PATH` | Đường dẫn file SQLite (mặc định `database/qlthuvien.db`). |

### Triển khai lên Render
Dự án đã có sẵn [render.yaml](render.yaml) và [.node-version](.node-version) (`22.14.0`). Khi tạo thủ công Web Service trên Render:
- **Build Command:** `npm ci --include=dev && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Environment Variables:** `NODE_VERSION=22.14.0`, `JWT_SECRET=<chuỗi bí mật ngẫu nhiên>`

### Tài khoản mẫu & Tài liệu bảo vệ
- **Tài khoản Seed (320 tài khoản — đăng nhập bằng Username, Email hoặc Mã thẻ):** xem chi tiết tại [docs/README.md](docs/README.md#3-lệnh-chạy-nhanh).
- **Bộ Slide & Tài liệu bảo vệ đầy đủ (6 phần + 111 Test Case Excel):**
  - Mục lục tài liệu: [docs/README.md](docs/README.md)
  - Slide PowerPoint (18 slide): [docs/QLThuVien-Bao-ve-BTL.pptx](docs/QLThuVien-Bao-ve-BTL.pptx)
  - Slide HTML tương tác (18 trang): [docs/presentation.html](docs/presentation.html)
  - Báo cáo Excel 111 Test Cases: [docs/QLThuVien-TestPlan-100-TestCases.xlsx](docs/QLThuVien-TestPlan-100-TestCases.xlsx)
