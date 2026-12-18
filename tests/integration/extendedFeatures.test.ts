import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../../src/server/app.js';
import { getTodayIso } from '../../src/server/domain/dateUtils.js';
import { addDaysIso } from '../../src/server/domain/loanPolicy.js';
import { createDatabase } from '../../src/server/repositories/sqlite/db.js';
import { seedDatabase } from '../../src/server/repositories/sqlite/seed.js';

describe('Extended Library Features — 4 Vai trò, Mượn Online, Thẻ, Giá bìa, Quy định & Sao lưu', () => {
  let db: DatabaseSync;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = createDatabase(':memory:');
    seedDatabase(db);
    app = createApp(db, 'test-secret');
  });

  afterEach(() => {
    db.close();
  });

  async function loginAs(identifier: string, password: string): Promise<string> {
    const res = await request(app).post('/api/auth/login').send({ identifier, password });
    expect(res.status).toBe(200);
    return res.body.token as string;
  }

  it('Khách chưa đăng nhập tra cứu sách & chi tiết sách công khai (200), bị chặn gửi yêu cầu mượn (401)', async () => {
    const books = await request(app).get('/api/books?q=Clean');
    expect(books.status).toBe(200);
    expect(books.body.books.length).toBeGreaterThanOrEqual(1);

    const detail = await request(app).get(`/api/books/${books.body.books[0].id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.book.cover_price).toBeGreaterThan(0);

    const unauthLoan = await request(app)
      .post('/api/loans/request')
      .send({ bookId: books.body.books[0].id });
    expect(unauthLoan.status).toBe(401);
  });

  it('Độc giả tự cập nhật hồ sơ cá nhân và đổi mật khẩu thành công', async () => {
    const token = await loginAs('sv02', 'SinhVien@123');

    const upd = await request(app)
      .patch('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ full_name: 'Phạm Thu Thảo (Đã sửa)', phone: '0988111222' });
    expect(upd.status).toBe(200);
    expect(upd.body.user.full_name).toBe('Phạm Thu Thảo (Đã sửa)');
    expect(upd.body.user.phone).toBe('0988111222');
    expect('password_hash' in upd.body.user).toBe(false);

    const badPass = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ current_password: 'WrongPassword', new_password: 'NewPass@2026', confirm_password: 'NewPass@2026' });
    expect(badPass.status).toBe(400);

    const okPass = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ current_password: 'SinhVien@123', new_password: 'NewPass@2026', confirm_password: 'NewPass@2026' });
    expect(okPass.status).toBe(200);

    const newToken = await loginAs('sv02', 'NewPass@2026');
    expect(newToken.length).toBeGreaterThan(10);
  });

  it('Quy trình Mượn sách Online 4 bước: Độc giả gửi yêu cầu -> Hủy/Từ chối hoàn kho -> Thủ thư duyệt cấp sách', async () => {
    const sv02Token = await loginAs('sv02', 'SinhVien@123');
    const libToken = await loginAs('thuthu', 'ThuThu@123');

    const beforeDetail = await request(app).get('/api/books/1');
    const beforeAvail = Number(beforeDetail.body.book.available_copies);
    expect(beforeAvail).toBeGreaterThanOrEqual(1);

    // 1. Độc giả gửi yêu cầu mượn online -> REQUESTED, tồn kho giảm 1
    const req1 = await request(app)
      .post('/api/loans/request')
      .set('Authorization', `Bearer ${sv02Token}`)
      .send({ bookId: 1, note: 'Mượn học môn CNPM' });
    expect(req1.status).toBe(201);
    expect(req1.body.loan.status).toBe('REQUESTED');

    const midDetail = await request(app).get('/api/books/1');
    expect(Number(midDetail.body.book.available_copies)).toBe(beforeAvail - 1);

    // 2. Độc giả tự hủy yêu cầu -> REJECTED, bản sao hoàn trả về kho (+1)
    const cancelRes = await request(app)
      .post(`/api/loans/${req1.body.loan.id}/reject`)
      .set('Authorization', `Bearer ${sv02Token}`)
      .send({ reason: 'Đổi sách khác' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.loan.status).toBe('REJECTED');

    const afterCancel = await request(app).get('/api/books/1');
    expect(Number(afterCancel.body.book.available_copies)).toBe(beforeAvail);

    // 3. Độc giả gửi yêu cầu lại, Thủ thư duyệt -> ACTIVE
    const req2 = await request(app)
      .post('/api/loans/request')
      .set('Authorization', `Bearer ${sv02Token}`)
      .send({ bookId: 1 });
    expect(req2.status).toBe(201);

    const approveRes = await request(app)
      .post(`/api/loans/${req2.body.loan.id}/approve`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({});
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.loan.status).toBe('ACTIVE');
    expect(approveRes.body.loan.librarian_id).not.toBeNull();
  });

  it('Quản lý thẻ bạn đọc: Chặn mượn khi thẻ hết hạn và Thủ thư gia hạn thẻ thành công', async () => {
    const sv02Token = await loginAs('sv02', 'SinhVien@123');
    const libToken = await loginAs('thuthu', 'ThuThu@123');

    const usersRes = await request(app)
      .get('/api/users?role=READER')
      .set('Authorization', `Bearer ${libToken}`);
    const sv02 = usersRes.body.users.find((u: { username: string }) => u.username === 'sv02');

    // Cho thẻ sv02 hết hạn hôm qua
    db.prepare('UPDATE users SET card_expires_at = ? WHERE id = ?').run(
      addDaysIso(getTodayIso(), -1),
      sv02.id
    );

    const blockedReq = await request(app)
      .post('/api/loans/request')
      .set('Authorization', `Bearer ${sv02Token}`)
      .send({ bookId: 1 });
    expect(blockedReq.status).toBe(400);
    expect(blockedReq.body.error).toContain('hết hạn');

    // Thủ thư gia hạn thẻ thêm 365 ngày
    const renewRes = await request(app)
      .post(`/api/users/${sv02.id}/renew-card`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ days: 365 });
    expect(renewRes.status).toBe(200);
    expect(renewRes.body.user.card_expires_at > getTodayIso()).toBe(true);

    // Sau gia hạn thẻ, gửi yêu cầu mượn thành công
    const okReq = await request(app)
      .post('/api/loans/request')
      .set('Authorization', `Bearer ${sv02Token}`)
      .send({ bookId: 1 });
    expect(okReq.status).toBe(201);
  });

  it('Biên mục giá bìa, thanh lý bản sao DISPOSED và trả sách hư hỏng tính % giá bìa', async () => {
    const libToken = await loginAs('thuthu', 'ThuThu@123');

    const createBook = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${libToken}`)
      .send({
        isbn: '978-6049000123',
        title: 'Sách Kiểm Thử Giá Bìa',
        author: 'Tác giả A',
        publish_year: 2025,
        category_id: 1,
        cover_url: 'https://example.com/cover.jpg',
        cover_price: 200_000,
        initial_copies: 2,
      });
    expect(createBook.status).toBe(201);
    expect(createBook.body.book.cover_price).toBe(200_000);
    expect(createBook.body.book.cover_url).toBe('https://example.com/cover.jpg');

    const [copy1, copy2] = createBook.body.copies;

    // Thanh lý bản sao copy1 -> không còn trong available_copies
    const disposeRes = await request(app)
      .patch(`/api/books/copies/${copy1.id}`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ status: 'DISPOSED' });
    expect(disposeRes.status).toBe(200);
    expect(disposeRes.body.copy.status).toBe('DISPOSED');

    const detail = await request(app).get(`/api/books/${createBook.body.book.id}`);
    expect(Number(detail.body.book.available_copies)).toBe(1);

    // Cho sv02 mượn copy2 và trả với tình trạng DAMAGED 50% giá bìa (= 100.000đ)
    const usersRes = await request(app)
      .get('/api/users?role=READER')
      .set('Authorization', `Bearer ${libToken}`);
    const sv02 = usersRes.body.users.find((u: { username: string }) => u.username === 'sv02');

    const issueRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerId: sv02.id, copyId: copy2.id });
    expect(issueRes.status).toBe(201);

    const returnRes = await request(app)
      .post(`/api/loans/${issueRes.body.loan.id}/return`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ condition: 'DAMAGED', damageCompensationPct: 50 });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.fine).not.toBeNull();
    expect(returnRes.body.fine.amount).toBe(100_000);
    expect(returnRes.body.fine.reason).toContain('50% giá bìa');
  });

  it('Admin cấu hình quy định chung, sao lưu JSON an toàn và Thủ thư xuất báo cáo CSV', async () => {
    const adminToken = await loginAs('admin', 'Admin@123');
    const libToken = await loginAs('thuthu', 'ThuThu@123');

    // Thủ thư bị chặn sửa cấu hình & sao lưu (403)
    const libPut = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ default_loan_days: 10 });
    expect(libPut.status).toBe(403);

    const libBackup = await request(app)
      .get('/api/settings/backup')
      .set('Authorization', `Bearer ${libToken}`);
    expect(libBackup.status).toBe(403);

    // Admin cập nhật số ngày mượn thành 7 ngày -> áp dụng ngay cho phiếu mới
    const adminPut = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ default_loan_days: 7, fine_tier1_rate: 10_000 });
    expect(adminPut.status).toBe(200);
    expect(adminPut.body.settings.default_loan_days).toBe(7);

    const usersRes = await request(app)
      .get('/api/users?role=READER')
      .set('Authorization', `Bearer ${libToken}`);
    const sv02 = usersRes.body.users.find((u: { username: string }) => u.username === 'sv02');
    const detail1 = await request(app).get('/api/books/1');
    const availCopy = detail1.body.copies.find((c: { status: string }) => c.status === 'AVAILABLE');

    const issueRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerId: sv02.id, copyId: availCopy.id, borrowDate: '2026-12-10' });
    expect(issueRes.status).toBe(201);
    expect(issueRes.body.loan.due_date).toBe('2026-12-17');

    // Admin xuất backup JSON không lộ password_hash
    const backupRes = await request(app)
      .get('/api/settings/backup')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(backupRes.status).toBe(200);
    expect(backupRes.body.users.length).toBe(320);
    expect(JSON.stringify(backupRes.body)).not.toContain('password_hash');

    // Thủ thư xuất báo cáo CSV
    const csvRes = await request(app)
      .get('/api/reports/export-csv')
      .set('Authorization', `Bearer ${libToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('BAO CAO THONG KE THU VIEN');
  });

  it('Trang chủ OPAC công khai GET /api/books/public-highlights trả thống kê, top sách và quy định (200)', async () => {
    const res = await request(app).get('/api/books/public-highlights');
    expect(res.status).toBe(200);
    expect(res.body.stats.totalTitles).toBe(130);
    expect(res.body.stats.totalCategories).toBe(10);
    expect(res.body.rules.default_loan_days).toBe(14);
    expect(res.body.rules.max_active_loans).toBe(5);
    expect(Array.isArray(res.body.topBooks)).toBe(true);
    expect(res.body.topBooks.length).toBeGreaterThanOrEqual(1);
  });

  it('Quầy Quét Mã Nhanh: quét mã thẻ + mã vạch cấp phiếu và quét mã vạch xem trước trả sách', async () => {
    const libToken = await loginAs('thuthu', 'ThuThu@123');
    const detail = await request(app).get('/api/books/1');
    const availCopy = detail.body.copies.find((c: { status: string }) => c.status === 'AVAILABLE');
    expect(availCopy).toBeDefined();

    // Quét mã thẻ A45102 + mã vạch TLU-BK-... -> lập phiếu ACTIVE
    const quickIssue = await request(app)
      .post('/api/loans/quick-issue')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerIdentifier: 'A45102', barcode: availCopy.barcode });
    expect(quickIssue.status).toBe(201);
    expect(quickIssue.body.loan.status).toBe('ACTIVE');
    expect(quickIssue.body.loan.barcode).toBe(availCopy.barcode);

    // Quét mã vạch bản sao đang mượn -> trả ReturnPreview đúng phiếu
    const scanByBarcode = await request(app)
      .get(`/api/loans/scan-return-preview?code=${encodeURIComponent(availCopy.barcode)}`)
      .set('Authorization', `Bearer ${libToken}`);
    expect(scanByBarcode.status).toBe(200);
    expect(scanByBarcode.body.loan.loan_code).toBe(quickIssue.body.loan.loan_code);

    // Quét mã không tồn tại -> 404
    const scanMissing = await request(app)
      .get('/api/loans/scan-return-preview?code=TLU-BK-99999')
      .set('Authorization', `Bearer ${libToken}`);
    expect(scanMissing.status).toBe(404);
  });

  it('Hàng đợi đặt trước trả queue_position & held_barcode khi READY, chuyển sang FULFILLED khi cấp phiếu', async () => {
    const sv01Token = await loginAs('sv01', 'SinhVien@123');
    const sv02Token = await loginAs('sv02', 'SinhVien@123');
    const libToken = await loginAs('thuthu', 'ThuThu@123');

    // sv01 đặt trước Clean Architecture (id=5, đang được sv02 mượn qua PM-2026-0004)
    const sv01Resv = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sv01Token}`)
      .send({ bookId: 5 });
    expect(sv01Resv.status).toBe(201);
    expect(sv01Resv.body.reservation.queue_position).toBe(1);

    // sv02 trả PM-2026-0004 -> sv01 chuyển READY kèm held_barcode
    const sv02Loans = await request(app)
      .get('/api/loans')
      .set('Authorization', `Bearer ${sv02Token}`);
    const loan04 = sv02Loans.body.loans.find((l: { loan_code: string }) => l.loan_code === 'PM-2026-0004');
    const ret04 = await request(app)
      .post(`/api/loans/${loan04.id}/return`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ condition: 'GOOD' });
    expect(ret04.status).toBe(200);

    const sv01List = await request(app)
      .get('/api/reservations')
      .set('Authorization', `Bearer ${sv01Token}`);
    const readyRow = sv01List.body.reservations.find(
      (r: { id: number }) => r.id === sv01Resv.body.reservation.id
    );
    expect(readyRow.status).toBe('READY');
    expect(readyRow.held_barcode).toMatch(/^TLU-BK-\d+$/);

    // Giải phóng điều kiện sv01 (trả PM-2026-0002 quá hạn & thu phạt) để giao sách từ phiếu READY
    const sv01Loans = await request(app)
      .get('/api/loans')
      .set('Authorization', `Bearer ${sv01Token}`);
    const loan02 = sv01Loans.body.loans.find((l: { loan_code: string }) => l.loan_code === 'PM-2026-0002');
    const ret02 = await request(app)
      .post(`/api/loans/${loan02.id}/return`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ condition: 'GOOD' });
    await request(app)
      .post(`/api/fines/${ret02.body.fine.id}/pay`)
      .set('Authorization', `Bearer ${libToken}`);

    // Thủ thư giao sách 1-click từ bản giữ chỗ READY -> phiếu mượn ACTIVE & đặt trước FULFILLED
    const issueReady = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerId: readyRow.reader_id, copyId: readyRow.held_copy_id });
    expect(issueReady.status).toBe(201);

    const afterFulfill = await request(app)
      .get('/api/reservations')
      .set('Authorization', `Bearer ${sv01Token}`);
    const fulfilledRow = afterFulfill.body.reservations.find(
      (r: { id: number }) => r.id === readyRow.id
    );
    expect(fulfilledRow.status).toBe('FULFILLED');
  });

  it('Thông báo GET /api/notifications cảnh báo quá hạn/nợ phạt cho Độc giả và tổng hợp điều hành cho Thủ thư', async () => {
    const sv01Token = await loginAs('sv01', 'SinhVien@123');
    const sv08Token = await loginAs('sv08', 'SinhVien@123');
    const libToken = await loginAs('thuthu', 'ThuThu@123');

    const sv01Notif = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${sv01Token}`);
    expect(sv01Notif.status).toBe(200);
    expect(sv01Notif.body.readerSummary.eligible).toBe(false);
    expect(sv01Notif.body.readerSummary.overdueLoansCount).toBeGreaterThanOrEqual(1);
    expect(sv01Notif.body.notifications.some((n: { id: string }) => n.id === 'reader-overdue')).toBe(true);

    const sv08Notif = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${sv08Token}`);
    expect(sv08Notif.status).toBe(200);
    expect(sv08Notif.body.readerSummary.eligible).toBe(false);
    expect(sv08Notif.body.readerSummary.unpaidFinesTotal).toBe(45_000);
    expect(
      sv08Notif.body.notifications.some((n: { id: string }) => n.id === 'reader-unpaid-fines')
    ).toBe(true);

    const libNotif = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${libToken}`);
    expect(libNotif.status).toBe(200);
    expect(libNotif.body.readerSummary).toBeNull();
    expect(libNotif.body.notifications.length).toBeGreaterThanOrEqual(1);
  });

  it('Danh mục 130 đầu sách có ISBN duy nhất, 100% cover_url, endpoint SVG bìa sách và tự động gán bìa khi thêm sách mới', async () => {
    const listRes = await request(app).get('/api/books');
    expect(listRes.status).toBe(200);
    const books = listRes.body.books as Array<{ id: number; isbn: string; cover_url: string; title: string }>;
    expect(books.length).toBe(130);
    expect(new Set(books.map((b) => b.isbn)).size).toBe(130);
    expect(books.every((b) => typeof b.cover_url === 'string' && b.cover_url.trim().length > 0)).toBe(true);

    const decodeSvg = (res: { text?: string; body: unknown }): string =>
      typeof res.text === 'string' && res.text.length > 0
        ? res.text
        : Buffer.isBuffer(res.body)
          ? res.body.toString('utf8')
          : String(res.body ?? '');

    const svgFirst = await request(app).get('/api/books/1/cover.svg');
    expect(svgFirst.status).toBe(200);
    expect(svgFirst.headers['content-type']).toContain('image/svg+xml');
    expect(decodeSvg(svgFirst)).toContain('<svg');

    const svgLast = await request(app).get('/api/books/130/cover.svg');
    expect(svgLast.status).toBe(200);
    expect(svgLast.headers['content-type']).toContain('image/svg+xml');
    expect(decodeSvg(svgLast)).toContain('<svg');

    const libToken = await loginAs('thuthu', 'ThuThu@123');
    const created = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${libToken}`)
      .send({
        isbn: '978-6049999888',
        title: 'Sách Kiểm Thử Ảnh Bìa Tự Động',
        author: 'Nguyễn Văn Kiểm Thử',
        publish_year: 2025,
        category_id: 1,
        shelf_location: 'Kệ A9-01',
        initial_copies: 1,
      });
    expect(created.status).toBe(201);
    expect(created.body.book.cover_url).toBe(`/api/books/${created.body.book.id}/cover.svg`);
  });
});
