# Phần 1: Phân tích Đề tài — Hệ thống Quản lý Thư viện Web (`QLThuVien`)

## 1.1. Bối cảnh và Đặt vấn đề
Tại các thư viện đại học (như Thư viện Trường Đại học Thăng Long), quy trình quản lý kho sách, thẻ bạn đọc, mượn – trả, gia hạn và tính phí phạt quá hạn nếu thực hiện thủ công bằng sổ sách hoặc bảng tính rời rạc sẽ phát sinh nhiều bất cập:
- Bạn đọc khó tra cứu nhanh tình trạng sách còn trên kệ hay đã có người mượn.
- Thủ thư mất thời gian kiểm tra thủ công số sách đang mượn, phiếu quá hạn, phí phạt chưa đóng và tính ngày lễ/Chủ nhật khi tính tiền phạt.
- Dễ xảy ra sai sót dữ liệu, xung đột khi có nhiều yêu cầu đặt trước cùng một đầu sách hoặc hết hạn giữ chỗ nhưng không giải phóng.
- Nếu mã nguồn viết dồn logic SQL lẫn nghiệp vụ, việc đổi hệ quản trị CSDL (ví dụ từ SQLite sang SQL Server/PostgreSQL) hoặc bảo trì sau này sẽ tốn kém và dễ gây lỗi hồi quy (*breakage*).

## 1.2. Mục tiêu và Phạm vi Dự án (Scope)

### Trong phạm vi (In-Scope)
- **Quản lý danh mục & bản sao sách:** phân tách giữa *Đầu sách (`books`)* và *Bản sao vật lý (`book_copies`)* theo mã vạch tuần tự `TLU-BK-NNN`, tìm kiếm/lọc đa tiêu chí.
- **Lưu thông sách (Mượn – Trả – Gia hạn):** cấp phiếu mượn mã tuần tự `PM-YYYY-NNNN` hạn 14 ngày (tối đa 5 cuốn/bạn đọc), gia hạn trực tuyến +7 ngày (tối đa 2 lần, chặn nếu quá hạn hoặc có người đặt trước), tính phí phạt lũy tiến minh bạch (5.000đ / 10.000đ / 15.000đ mỗi ngày, trần 200.000đ, tịnh tiến ngày lễ & Chủ nhật).
- **Đặt trước sách & điều phối hàng đợi:** phiếu đặt trước `PENDING` có hiệu lực 30 ngày; khi có bản sao trả về, hệ thống tự động giữ chỗ 3 ngày (`READY`) kèm `held_copy_id`; nếu quá hạn hoặc bị hủy khi đang `READY`, hệ thống tự động chuyển sang `EXPIRED`/`CANCELLED` và nhường bản sao cho người kế tiếp trong hàng đợi.
- **Quản lý tài khoản & phân quyền chặt 3 vai trò:** Bạn đọc (`READER`), Thủ thư (`LIBRARIAN`), Quản trị viên (`ADMIN` — độc quyền quản lý tạo/khóa tài khoản).
- **Báo cáo & Nhật ký hệ thống:** Dashboard thống kê KPI (dành cho Thủ thư/Admin), biểu đồ thể loại, top sách mượn nhiều, cảnh báo quá hạn và `audit_logs`.

### Ngoài phạm vi (Out-of-Scope)
- Thanh toán trực tuyến qua cổng ngân hàng/VNPay (thu phí thực hiện xác nhận tại quầy).
- Đọc sách điện tử (eBook/DRM) và tích hợp máy quét mã vạch phần cứng chuyên dụng.

---

## 1.3. Lựa chọn & Biện minh Mô hình Tiến trình (Chương 1–2)
Nhóm lựa chọn mô hình **Lặp & Tăng trưởng kết hợp Agile/Scrum và TDD**:
1. **Lý do chọn:** Yêu cầu nghiệp vụ thư viện có các quy tắc chi tiết dễ phát sinh thay đổi (ví dụ bổ sung quy tắc miễn ngày lễ khi tính phí phạt, bổ sung cơ chế tự hết hạn giữ chỗ đặt trước). Mô hình Thác nước (Waterfall) khó phản hồi nhanh và dồn kiểm thử xuống cuối dễ gặp rủi ro tích hợp.
2. **Cách áp dụng trong dự án:**
   - Chia làm các vòng lặp ngắn: Khởi tạo & Thiết kế 3NF → Domain Logic theo TDD (`Red → Green → Refactor`) → Backend 4 tầng + Mock/Integration Test → Frontend React → Tinh chỉnh bảo mật/3NF/tài liệu & phát hành `v1.1.0`.
   - Áp dụng kiểm thử tự động và CI (GitHub Actions) ngay từ đầu để ngăn *breakage* khi thay đổi.

---

## 1.4. Đặc tả Yêu cầu (SRS) & Phân loại MoSCoW (Chương 4)

### Yêu cầu Chức năng (Functional Requirements)
| Mã YC | Tên yêu cầu | Vai trò | Mức MoSCoW |
|---|---|---|---|
| **FR-01** | Đăng nhập, xác thực JWT và phân quyền 3 vai trò | Tất cả | **Must** |
| **FR-02** | Tìm kiếm, lọc đầu sách theo tên, tác giả, ISBN, thể loại và xem bản sao | Bạn đọc, Thủ thư | **Must** |
| **FR-03** | Thêm/cập nhật đầu sách và bổ sung bản sao vật lý theo mã vạch | Thủ thư / Admin | **Must** |
| **FR-04** | Lập phiếu mượn sách (kiểm tra giới hạn 5 cuốn, không quá hạn, không nợ phạt) | Thủ thư / Admin | **Must** |
| **FR-05** | Gia hạn phiếu mượn trực tuyến (+7 ngày, tối đa 2 lần, chặn khi có đặt trước) | Bạn đọc / Thủ thư | **Must** |
| **FR-06** | Trả sách, xem trước và tự động tính phí phạt quá hạn (lũy tiến + lễ/Chủ nhật) | Thủ thư / Admin | **Must** |
| **FR-07** | Đặt trước sách khi hết bản sao, giữ chỗ 3 ngày, tự hết hạn và chuyển hàng đợi | Bạn đọc / Thủ thư | **Should** |
| **FR-08** | Quản lý thu phí phạt / miễn giảm phí phạt | Thủ thư / Admin | **Should** |
| **FR-09** | Quản lý tài khoản, cấp mới và khóa/mở khóa tài khoản | **Chỉ Admin** | **Should** |
| **FR-10** | Bảng điều khiển thống kê KPI, biểu đồ thể loại và nhật ký hoạt động | **Thủ thư / Admin** | **Could** |
| **FR-11** | Bạn đọc xem phiếu mượn, phiếu đặt trước và phí phạt cá nhân | Bạn đọc | **Must** |

### Yêu cầu Phi chức năng (Non-Functional Requirements)
| Mã YC | Nhóm | Mô tả chi tiết |
|---|---|---|
| **NFR-01** | Bảo mật | Mật khẩu băm bằng `bcryptjs` (salt 10 vòng), xác thực API qua JWT Bearer token, kiểm soát RBAC hai lớp (Route + Service). |
| **NFR-02** | Tính toàn vẹn & Giao dịch | CSDL SQLite bật `PRAGMA foreign_keys = ON`, chuẩn hóa 3NF; mọi nghiệp vụ ghi nhiều bảng chạy trong giao dịch nguyên tử (`IUnitOfWork` / `BEGIN IMMEDIATE`), sinh mã phiếu tuần tự `PM-YYYY-NNNN` kết hợp ràng buộc `UNIQUE`. |
| **NFR-03** | Khả năng bảo trì & mở rộng | Áp dụng kiến trúc 4 tầng & nguyên lý che giấu thông tin (Parnas): tách hoàn toàn `domain/` và `services/` khỏi SQLite (`dateUtils.ts`, `IUnitOfWork`), kiểm chứng tự động bằng `architecture.test.ts`. |
| **NFR-04** | Khả năng kiểm thử | Logic cốt lõi tách thành hàm thuần, đạt độ bao phủ Unit + Integration test cao và chạy tự động qua CI. |

---

## 1.5. Ma trận Truy xuất Yêu cầu (RTM — Chương 4 & 5)
| ID Yêu cầu | Use Case | Module mã nguồn | Test Case kiểm chứng | Trạng thái |
|---|---|---|---|---|
| FR-01 | UC-00 | `authService.ts`, `middleware/auth.ts` | `api.test.ts` (401/403 RBAC) | Đạt |
| FR-02 | UC-01 | `bookService.ts`, `bookRepo.ts` | `api.test.ts` (Search & Detail) | Đạt |
| FR-03 | UC-08 | `bookService.ts`, `codeFormat.ts` | `codeFormat.test.ts`, `api.test.ts` | Đạt |
| FR-04 | UC-05, UC-11 | `loanPolicy.ts`, `loanService.ts`, `unitOfWork.ts` | `loanPolicy.test.ts`, `loanService.test.ts`, `api.test.ts` | Đạt |
| FR-05 | UC-03 | `loanPolicy.ts`, `loanService.ts` | `loanPolicy.test.ts`, `loanService.test.ts`, `api.test.ts` | Đạt |
| FR-06 | UC-06, UC-12 | `fineCalculator.ts`, `loanService.ts` | `fineCalculator.test.ts` (14 TC), `loanService.test.ts`, `api.test.ts` | Đạt |
| FR-07 | UC-02 | `reservationService.ts`, `reservationQueue.ts` | `reservationService.test.ts`, `api.test.ts` (lazy expiry) | Đạt |
| FR-08 | UC-07 | `fineService.ts`, `fineRepo.ts` | `fineUserService.test.ts`, `api.test.ts` | Đạt |
| FR-09 | UC-10 | `userService.ts`, `userRoutes.ts` | `fineUserService.test.ts`, `api.test.ts` (403 LIBRARIAN) | Đạt |
| FR-10 | UC-09 | `reportService.ts`, `reportRoutes.ts` | `api.test.ts` (200 Staff / 403 Reader) | Đạt |
| FR-11 | UC-04 | `loanService.ts`, `reservationService.ts`, `fineService.ts` | `loanService.test.ts`, `reservationService.test.ts`, `fineUserService.test.ts` | Đạt |

---

## 1.6. Kế hoạch Tiến hóa, Quản lý Phiên bản & Ứng dụng AI (Chương 8–9)
- **Quản lý phiên bản:** Áp dụng Semantic Versioning `MAJOR.MINOR.PATCH` — bản phát hành đầu tiên `v1.0.0`, bản nâng cấp rà soát đồng bộ bảo mật/3NF/hết hạn giữ chỗ hiện tại gắn thẻ **`v1.1.0`** (chi tiết tại [CHANGELOG.md](file:///c:/Users/chien/OneDrive/Máy%20tính/BTLWEB/CHANGELOG.md)).
- **Ứng dụng công cụ AI có trách nhiệm (5 nguyên tắc):**
  1. Con người xác định đặc tả, oracle kiểm thử và chịu trách nhiệm cuối cùng với mọi dòng mã.
  2. Không đưa dữ liệu nhạy cảm hay bí mật hệ thống vào prompt.
  3. Mọi mã/test do AI gợi ý đều phải chạy kiểm chứng thực tế bằng `tsc --noEmit` và `vitest`.
  4. Lưu nhật ký các lần dùng AI (ví dụ: rà soát bài toán ngày hạn trả rơi vào Chủ nhật `2026-12-13` khi sinh dữ liệu seed quá hạn 5 ngày — phát hiện và hiệu chỉnh oracle test để phản ánh đúng luật tịnh tiến ngày nghỉ).
  5. Giữ cấu trúc module sạch, không lạm dụng pattern phức tạp dư thừa.
