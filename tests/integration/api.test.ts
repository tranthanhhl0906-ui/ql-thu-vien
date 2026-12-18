import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { getTodayIso } from '../../src/server/domain/dateUtils.js';
import { addDaysIso } from '../../src/server/domain/loanPolicy.js';
import { createApp } from '../../src/server/app.js';
import { createDatabase } from '../../src/server/repositories/sqlite/db.js';
import { seedDatabase } from '../../src/server/repositories/sqlite/seed.js';

describe('QLThuVien REST API - Integration Tests (SQLite :memory:)', () => {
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

  async function loginAs(email: string, password: string): Promise<string> {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return res.body.token as string;
  }

  it('GET /api/health trả về trạng thái ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('Phân quyền RBAC: Bạn đọc (READER) không được thêm sách hay lập phiếu mượn (403)', async () => {
    const svToken = await loginAs('sv01@thanglong.edu.vn', 'SinhVien@123');
    const createBookRes = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${svToken}`)
      .send({
        isbn: '978-9999999999',
        title: 'Sách thử quyền',
        author: 'Test',
        publish_year: 2025,
        category_id: 1,
      });
    expect(createBookRes.status).toBe(403);

    const issueRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${svToken}`)
      .send({ readerId: 3, copyId: 1 });
    expect(issueRes.status).toBe(403);
  });

  it('Thủ thư thêm đầu sách mới + tìm kiếm sách hoạt động chính xác', async () => {
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');

    const listRes = await request(app).get('/api/books');
    expect(listRes.status).toBe(200);
    expect(listRes.body.books.length).toBe(130);

    const createRes = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${libToken}`)
      .send({
        isbn: '978-0321601919',
        title: 'Continuous Delivery',
        author: 'Jez Humble, David Farley',
        publish_year: 2010,
        category_id: 1,
        shelf_location: 'Kệ A2-09',
        initial_copies: 2,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.book.title).toBe('Continuous Delivery');
    expect(createRes.body.copies.length).toBe(2);

    const searchRes = await request(app).get('/api/books?q=Continuous');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.books.length).toBe(1);
  });

  it('Luồng End-to-End: Đặt trước sách hết -> Gia hạn -> Trả sách quá hạn tính phạt -> Thu phí -> Dashboard', async () => {
    const sv01Token = await loginAs('sv01@thanglong.edu.vn', 'SinhVien@123');
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');

    // 0. Lấy số liệu ban đầu trước khi trả sách & thu phí
    const initialReport = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${libToken}`);
    expect(initialReport.status).toBe(200);
    const beforeUnpaid = initialReport.body.kpis.unpaidFinesTotal as number;
    const beforePaid = initialReport.body.kpis.paidFinesTotal as number;

    // 1. sv01 đặt trước Clean Architecture (hiện có 0 bản sao sẵn sàng)
    const booksRes = await request(app).get('/api/books?q=Clean Architecture');
    const cleanArchBook = booksRes.body.books[0];
    expect(Number(cleanArchBook.available_copies)).toBe(0);

    const reserveRes = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sv01Token}`)
      .send({ bookId: cleanArchBook.id });
    expect(reserveRes.status).toBe(201);
    expect(reserveRes.body.reservation.status).toBe('PENDING');

    // 2. sv01 gia hạn phiếu PM-2026-0001 thành công, nhưng bị chặn ở phiếu PM-2026-0003 (đã gia hạn 2 lần)
    const loansRes = await request(app)
      .get('/api/loans')
      .set('Authorization', `Bearer ${sv01Token}`);
    const loanRenewOk = loansRes.body.loans.find((l: { loan_code: string }) => l.loan_code === 'PM-2026-0001');
    const loanMaxRenew = loansRes.body.loans.find((l: { loan_code: string }) => l.loan_code === 'PM-2026-0003');
    const loanOverdue = loansRes.body.loans.find((l: { loan_code: string }) => l.loan_code === 'PM-2026-0002');

    const renewOkRes = await request(app)
      .post(`/api/loans/${loanRenewOk.id}/renew`)
      .set('Authorization', `Bearer ${sv01Token}`)
      .send({});
    expect(renewOkRes.status).toBe(200);
    expect(renewOkRes.body.loan.renew_count).toBe(1);

    const renewFailRes = await request(app)
      .post(`/api/loans/${loanMaxRenew.id}/renew`)
      .set('Authorization', `Bearer ${sv01Token}`)
      .send({});
    expect(renewFailRes.status).toBe(400);

    // 3. Thủ thư xem trước phí phạt và trả phiếu quá hạn (>= 5 ngày)
    const previewRes = await request(app)
      .get(`/api/loans/${loanOverdue.id}/return-preview`)
      .set('Authorization', `Bearer ${libToken}`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.daysLate).toBeGreaterThanOrEqual(5);
    expect(previewRes.body.daysLate).toBeLessThanOrEqual(7);
    const expectedFine = previewRes.body.daysLate * 5_000;
    expect(previewRes.body.lateFineAmount).toBe(expectedFine);

    const returnRes = await request(app)
      .post(`/api/loans/${loanOverdue.id}/return`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ condition: 'GOOD' });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.fine.amount).toBe(expectedFine);
    expect(returnRes.body.fine.status).toBe('UNPAID');

    // 4. Thủ thư thu tiền phí phạt
    const payRes = await request(app)
      .post(`/api/fines/${returnRes.body.fine.id}/pay`)
      .set('Authorization', `Bearer ${libToken}`);
    expect(payRes.status).toBe(200);
    expect(payRes.body.fine.status).toBe('PAID');

    // 5. Thủ thư lập phiếu mượn mới cho sv02 (sách Sommerville copy 1)
    const usersRes = await request(app)
      .get('/api/users?role=READER')
      .set('Authorization', `Bearer ${libToken}`);
    const sv02 = usersRes.body.users.find((u: { email: string }) => u.email === 'sv02@thanglong.edu.vn');
    const detailRes = await request(app).get('/api/books/1');
    const availCopy = detailRes.body.copies.find((c: { status: string }) => c.status === 'AVAILABLE');

    const issueRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerId: sv02.id, copyId: availCopy.id });
    expect(issueRes.status).toBe(201);

    // 6. Kiểm tra Dashboard summary
    const reportRes = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${libToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.kpis.totalTitles).toBe(130);
    expect(reportRes.body.kpis.unpaidFinesTotal).toBe(beforeUnpaid);
    expect(reportRes.body.kpis.paidFinesTotal).toBe(beforePaid + expectedFine);
  });

  it('Quản trị viên có thể tạo và khóa tài khoản người dùng', async () => {
    const adminToken = await loginAs('admin@thanglong.edu.vn', 'Admin@123');
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.role).toBe('ADMIN');

    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    const createRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        member_code: 'A45999',
        full_name: 'Nguyễn Văn Kiểm Thử',
        email: 'testuser@thanglong.edu.vn',
        password: 'Password@123',
        role: 'READER',
      });
    expect(createRes.status).toBe(201);

    const lockRes = await request(app)
      .patch(`/api/users/${createRes.body.user.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'LOCKED' });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.user.status).toBe('LOCKED');

    // Tài khoản bị khóa không đăng nhập được (403)
    const loginLocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'testuser@thanglong.edu.vn', password: 'Password@123' });
    expect(loginLocked.status).toBe(403);
  });

  it('Cập nhật sách, thêm bản sao, hủy đặt trước và danh sách phí phạt hoạt động đầy đủ', async () => {
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');
    const sv01Token = await loginAs('sv01@thanglong.edu.vn', 'SinhVien@123');

    const catsRes = await request(app).get('/api/books/categories');
    expect(catsRes.status).toBe(200);
    expect(catsRes.body.categories.length).toBe(10);

    const patchBook = await request(app)
      .patch('/api/books/1')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ shelf_location: 'Kệ A1-01-Mới' });
    expect(patchBook.status).toBe(200);
    expect(patchBook.body.book.shelf_location).toBe('Kệ A1-01-Mới');

    const addCopy = await request(app)
      .post('/api/books/1/copies')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ barcode: 'TLU-BK-999', condition: 'NEW' });
    expect(addCopy.status).toBe(201);

    // sv01 đặt trước Clean Architecture (id=5) rồi hủy đặt trước
    const createResv = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sv01Token}`)
      .send({ bookId: 5 });
    expect(createResv.status).toBe(201);

    const listResv = await request(app)
      .get('/api/reservations')
      .set('Authorization', `Bearer ${sv01Token}`);
    expect(listResv.status).toBe(200);
    expect(listResv.body.reservations.length).toBeGreaterThanOrEqual(1);

    const cancelResv = await request(app)
      .post(`/api/reservations/${createResv.body.reservation.id}/cancel`)
      .set('Authorization', `Bearer ${sv01Token}`);
    expect(cancelResv.status).toBe(200);
    expect(cancelResv.body.reservation.status).toBe('CANCELLED');

    const finesRes = await request(app)
      .get('/api/fines')
      .set('Authorization', `Bearer ${libToken}`);
    expect(finesRes.status).toBe(200);
    expect(finesRes.body.fines.length).toBeGreaterThanOrEqual(1);
  });

  it('RBAC bảo mật chặt: Thủ thư không thể tạo tài khoản (403); Bạn đọc không xem được Dashboard (403)', async () => {
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');
    const sv01Token = await loginAs('sv01@thanglong.edu.vn', 'SinhVien@123');

    const libCreateAdmin = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${libToken}`)
      .send({
        member_code: 'AD999',
        full_name: 'Hacker Admin',
        email: 'hackadmin@tlu.vn',
        password: 'Password@123',
        role: 'ADMIN',
      });
    expect(libCreateAdmin.status).toBe(403);

    const libCreateReader = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${libToken}`)
      .send({
        member_code: 'A45888',
        full_name: 'Reader By Lib',
        email: 'readerbylib@tlu.vn',
        password: 'Password@123',
        role: 'READER',
      });
    expect(libCreateReader.status).toBe(403);

    const svReport = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${sv01Token}`);
    expect(svReport.status).toBe(403);
  });

  it('Hết hạn đặt trước READY (lazy expiration) tự chuyển sang EXPIRED và nhường bản sao cho người kế tiếp', async () => {
    const sv01Token = await loginAs('sv01@thanglong.edu.vn', 'SinhVien@123');
    const sv02Token = await loginAs('sv02@thanglong.edu.vn', 'SinhVien@123');
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');

    // 1. sv01 đặt trước Clean Architecture (id=5, đang được sv02 mượn qua PM-2026-0004)
    const sv01Reserve = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sv01Token}`)
      .send({ bookId: 5 });
    expect(sv01Reserve.status).toBe(201);
    const sv01ResId = sv01Reserve.body.reservation.id as number;

    // 2. Thủ thư trả phiếu PM-2026-0004 của sv02 -> sv01 chuyển sang READY, bản sao sang RESERVED
    const sv02Loans = await request(app)
      .get('/api/loans')
      .set('Authorization', `Bearer ${sv02Token}`);
    const loan04 = sv02Loans.body.loans.find((l: { loan_code: string }) => l.loan_code === 'PM-2026-0004');
    const return04 = await request(app)
      .post(`/api/loans/${loan04.id}/return`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ condition: 'GOOD' });
    expect(return04.status).toBe(200);
    expect(return04.body.fulfilledReservationId).toBe(sv01ResId);

    // 3. sv02 đặt trước Clean Architecture (PENDING) đứng sau sv01
    const sv02Reserve = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sv02Token}`)
      .send({ bookId: 5 });
    expect(sv02Reserve.status).toBe(201);
    const sv02ResId = sv02Reserve.body.reservation.id as number;

    // 4. Giả lập phiếu READY của sv01 quá hạn hôm qua
    db.prepare('UPDATE reservations SET expires_at = ? WHERE id = ?').run(
      addDaysIso(getTodayIso(), -1),
      sv01ResId
    );

    // 5. Gọi GET /api/reservations kích hoạt lazy expiration -> sv01 thành EXPIRED, sv02 lên READY, copy vẫn RESERVED
    const listAll = await request(app)
      .get('/api/reservations')
      .set('Authorization', `Bearer ${libToken}`);
    expect(listAll.status).toBe(200);
    const r1 = listAll.body.reservations.find((r: { id: number }) => r.id === sv01ResId);
    const r2 = listAll.body.reservations.find((r: { id: number }) => r.id === sv02ResId);
    expect(r1.status).toBe('EXPIRED');
    expect(r2.status).toBe('READY');
    expect(r2.held_copy_id).not.toBeNull();

    const book5Detail = await request(app).get('/api/books/5');
    expect(book5Detail.body.copies[0].status).toBe('RESERVED');
  });

  it('Mã phiếu mượn sinh tuần tự chuẩn PM-YYYY-NNNN và không trùng nhau', async () => {
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');
    const usersRes = await request(app)
      .get('/api/users?role=READER')
      .set('Authorization', `Bearer ${libToken}`);
    const sv02 = usersRes.body.users.find((u: { email: string }) => u.email === 'sv02@thanglong.edu.vn');
    const detailRes = await request(app).get('/api/books/1');
    const availCopies = detailRes.body.copies.filter((c: { status: string }) => c.status === 'AVAILABLE');
    expect(availCopies.length).toBeGreaterThanOrEqual(2);

    const issue1 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerId: sv02.id, copyId: availCopies[0].id });
    expect(issue1.status).toBe(201);
    expect(issue1.body.loan.loan_code).toMatch(/^PM-\d{4}-\d{4}$/);

    const issue2 = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerId: sv02.id, copyId: availCopies[1].id });
    expect(issue2.status).toBe(201);
    expect(issue2.body.loan.loan_code).toMatch(/^PM-\d{4}-\d{4}$/);
    expect(issue2.body.loan.loan_code).not.toBe(issue1.body.loan.loan_code);
  });

  it('Dữ liệu mẫu mở rộng gồm 320 người dùng đủ 3 vai trò và tài khoản sv15 LOCKED bị chặn đăng nhập (403)', async () => {
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');
    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${libToken}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.users.length).toBe(320);

    const roles = new Set(usersRes.body.users.map((u: { role: string }) => u.role));
    expect(roles.has('ADMIN')).toBe(true);
    expect(roles.has('LIBRARIAN')).toBe(true);
    expect(roles.has('READER')).toBe(true);

    const lockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sv15@thanglong.edu.vn', password: 'SinhVien@123' });
    expect(lockedLogin.status).toBe(403);
  });

  it('Kho sách mở rộng từ metaisach.com (30 đầu sách, 10 thể loại, 90 bản sao) và tìm kiếm hoạt động đúng', async () => {
    const catsRes = await request(app).get('/api/books/categories');
    expect(catsRes.status).toBe(200);
    expect(catsRes.body.categories.length).toBeGreaterThanOrEqual(10);

    const booksRes = await request(app).get('/api/books');
    expect(booksRes.status).toBe(200);
    expect(booksRes.body.books.length).toBeGreaterThanOrEqual(30);

    const totalCopies = booksRes.body.books.reduce(
      (sum: number, b: { total_copies: number }) => sum + Number(b.total_copies),
      0
    );
    expect(totalCopies).toBeGreaterThanOrEqual(90);

    const dacNhanTam = await request(app).get('/api/books?q=' + encodeURIComponent('Đắc Nhân Tâm'));
    expect(dacNhanTam.status).toBe(200);
    expect(dacNhanTam.body.books.some((b: { author: string }) => b.author.includes('Dale Carnegie'))).toBe(
      true
    );
  });

  it('Admin phân quyền vai trò (hiệu lực ngay trên JWT), đặt lại mật khẩu, khóa tức thời; Quản lý thêm thể loại & bản sao', async () => {
    const adminToken = await loginAs('admin@thanglong.edu.vn', 'Admin@123');
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');
    const sv03Token = await loginAs('sv03@thanglong.edu.vn', 'SinhVien@123');

    // 1. Ma trận phân quyền qua API
    const permRes = await request(app)
      .get('/api/auth/permissions')
      .set('Authorization', `Bearer ${libToken}`);
    expect(permRes.status).toBe(200);
    expect(permRes.body.role).toBe('LIBRARIAN');
    expect(permRes.body.permissions).toContain('CATEGORY_CREATE');
    expect(permRes.body.permissions).not.toContain('USER_CHANGE_ROLE');

    // 2. Thủ thư/Quản lý tạo thể loại + cập nhật bản sao thành công, nhưng bị chặn xóa sách & phân quyền user (403)
    const addCat = await request(app)
      .post('/api/books/categories')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ code: 'YTE', name: 'Y học & Sức khỏe', description: 'Tài liệu y học thường thức' });
    expect(addCat.status).toBe(201);
    const catId = addCat.body.category.id as number;

    const createBook = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${libToken}`)
      .send({
        isbn: '978-6049999991',
        title: 'Sách kiểm thử xóa',
        author: 'Tác giả Test',
        publish_year: 2024,
        category_id: catId,
        initial_copies: 1,
      });
    expect(createBook.status).toBe(201);
    const tempBookId = createBook.body.book.id as number;
    const tempCopyId = createBook.body.copies[0].id as number;

    const updCopy = await request(app)
      .patch(`/api/books/copies/${tempCopyId}`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ condition: 'FAIR', status: 'LOST' });
    expect(updCopy.status).toBe(200);
    expect(updCopy.body.copy.status).toBe('LOST');
    expect(updCopy.body.copy.condition).toBe('FAIR');

    const libDeleteBook = await request(app)
      .delete(`/api/books/${tempBookId}`)
      .set('Authorization', `Bearer ${libToken}`);
    expect(libDeleteBook.status).toBe(403);

    // Admin xóa sách chưa từng mượn -> 200; xóa sách #1 có phiếu mượn -> 409
    const adminDeleteTemp = await request(app)
      .delete(`/api/books/${tempBookId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDeleteTemp.status).toBe(200);

    const adminDeleteUsed = await request(app)
      .delete('/api/books/1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDeleteUsed.status).toBe(409);

    // 3. Phân quyền sv03: ban đầu READER bị chặn Dashboard (403)
    const beforeDash = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${sv03Token}`);
    expect(beforeDash.status).toBe(403);

    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    const sv03 = usersRes.body.users.find((u: { email: string }) => u.email === 'sv03@thanglong.edu.vn');

    // LIBRARIAN không được phân quyền sv03 -> 403
    const libPromote = await request(app)
      .patch(`/api/users/${sv03.id}`)
      .set('Authorization', `Bearer ${libToken}`)
      .send({ role: 'LIBRARIAN' });
    expect(libPromote.status).toBe(403);

    // ADMIN nâng sv03 -> LIBRARIAN -> token cũ của sv03 có hiệu lực ngay lập tức
    const promote = await request(app)
      .patch(`/api/users/${sv03.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'LIBRARIAN', full_name: 'Trần Quốc Bảo (Quản lý)' });
    expect(promote.status).toBe(200);
    expect(promote.body.user.role).toBe('LIBRARIAN');

    const afterDash = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${sv03Token}`);
    expect(afterDash.status).toBe(200);

    // 4. ADMIN đặt lại mật khẩu cho sv03 và đăng nhập bằng mật khẩu mới
    const resetRes = await request(app)
      .post(`/api/users/${sv03.id}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'NewSvPassword@2026' });
    expect(resetRes.status).toBe(200);
    const newToken = await loginAs('sv03@thanglong.edu.vn', 'NewSvPassword@2026');
    expect(newToken.length).toBeGreaterThan(10);

    // 5. ADMIN khóa sv03 -> JWT đang cầm bị chặn ngay (403)
    const lockRes = await request(app)
      .patch(`/api/users/${sv03.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'LOCKED' });
    expect(lockRes.status).toBe(200);
    const blockedCall = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${newToken}`);
    expect(blockedCall.status).toBe(403);
  });

  it('Đăng ký bạn đọc mới (POST /api/auth/register), đăng nhập bằng username và không làm lộ password_hash', async () => {
    // 1. Mật khẩu nhập lại không khớp -> 400
    const mismatchRes = await request(app).post('/api/auth/register').send({
      full_name: 'Nguyễn Minh Tâm',
      username: 'tamnguyen',
      email: 'tamnguyen@thanglong.edu.vn',
      password: 'DocGia@2026',
      confirm_password: 'SaiMatKhau',
    });
    expect(mismatchRes.status).toBe(400);

    // 2. Đăng ký thành công -> 201, không trả về mật khẩu hay hash
    const registerRes = await request(app).post('/api/auth/register').send({
      full_name: 'Nguyễn Minh Tâm',
      username: 'tamnguyen',
      email: 'tamnguyen@thanglong.edu.vn',
      phone: '0988777666',
      password: 'DocGia@2026',
      confirm_password: 'DocGia@2026',
    });
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.username).toBe('tamnguyen');
    expect(JSON.stringify(registerRes.body)).not.toContain('DocGia@2026');
    expect(JSON.stringify(registerRes.body)).not.toContain('password_hash');

    // 3. Trùng username hoặc email -> 409
    const dupUser = await request(app).post('/api/auth/register').send({
      full_name: 'Trùng Username',
      username: 'tamnguyen',
      email: 'other@thanglong.edu.vn',
      password: 'DocGia@2026',
      confirm_password: 'DocGia@2026',
    });
    expect(dupUser.status).toBe(409);

    const dupEmail = await request(app).post('/api/auth/register').send({
      full_name: 'Trùng Email',
      username: 'tamnguyen2',
      email: 'tamnguyen@thanglong.edu.vn',
      password: 'DocGia@2026',
      confirm_password: 'DocGia@2026',
    });
    expect(dupEmail.status).toBe(409);

    // 4. Đăng nhập bằng username -> 200, vai trò mặc định READER, mã BD-0001
    const loginByUsername = await request(app).post('/api/auth/login').send({
      username: 'tamnguyen',
      password: 'DocGia@2026',
    });
    expect(loginByUsername.status).toBe(200);
    expect(loginByUsername.body.user.username).toBe('tamnguyen');
    expect(loginByUsername.body.user.role).toBe('READER');
    expect(loginByUsername.body.user.member_code).toMatch(/^BD-\d{4}$/);
    expect('password_hash' in loginByUsername.body.user).toBe(false);

    // 5. Seed user cũng đăng nhập được bằng username + /api/users không trả password_hash
    const libLogin = await request(app).post('/api/auth/login').send({
      identifier: 'thuthu',
      password: 'ThuThu@123',
    });
    expect(libLogin.status).toBe(200);
    const listUsers = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${libLogin.body.token}`);
    expect(listUsers.status).toBe(200);
    for (const u of listUsers.body.users) {
      expect('password_hash' in u).toBe(false);
    }
  });

  it('Phân bổ 320 người dùng (5 Admin, 15 Thủ thư, 300 Bạn đọc) có định danh duy nhất và lọc ?role=READER chính xác', async () => {
    const adminToken = await loginAs('admin@thanglong.edu.vn', 'Admin@123');
    const allRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allRes.status).toBe(200);

    const allUsers = allRes.body.users as Array<{
      username: string;
      member_code: string;
      email: string;
      role: string;
      status: string;
    }>;
    expect(allUsers.length).toBe(320);
    expect(allUsers.filter((u) => u.role === 'ADMIN').length).toBe(5);
    expect(allUsers.filter((u) => u.role === 'LIBRARIAN').length).toBe(15);
    expect(allUsers.filter((u) => u.role === 'READER').length).toBe(300);
    expect(allUsers.filter((u) => u.status === 'LOCKED').length).toBe(13);
    expect(allUsers.filter((u) => u.status === 'ACTIVE').length).toBe(307);

    expect(new Set(allUsers.map((u) => u.username)).size).toBe(320);
    expect(new Set(allUsers.map((u) => u.member_code)).size).toBe(320);
    expect(new Set(allUsers.map((u) => u.email)).size).toBe(320);

    const readersRes = await request(app)
      .get('/api/users?role=READER')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(readersRes.status).toBe(200);
    expect(readersRes.body.users.length).toBe(300);
    expect(readersRes.body.users.every((u: { role: string }) => u.role === 'READER')).toBe(true);
    expect(readersRes.body.users.every((u: Record<string, unknown>) => !('password_hash' in u))).toBe(true);
  });

  it('Đăng nhập thực tế bằng tài khoản thuộc lô 300 người dùng bổ sung (admin05, thuthu12, sv188, chặn sv300 LOCKED)', async () => {
    const ad05 = await request(app).post('/api/auth/login').send({
      identifier: 'admin05',
      password: 'Admin@123',
    });
    expect(ad05.status).toBe(200);
    expect(ad05.body.user.role).toBe('ADMIN');
    expect(ad05.body.user.member_code).toBe('AD005');

    const lib12 = await request(app).post('/api/auth/login').send({
      identifier: 'TT012',
      password: 'ThuThu@123',
    });
    expect(lib12.status).toBe(200);
    expect(lib12.body.user.role).toBe('LIBRARIAN');
    expect(lib12.body.user.username).toBe('thuthu12');

    const sv188 = await request(app).post('/api/auth/login').send({
      identifier: 'sv188@thanglong.edu.vn',
      password: 'SinhVien@123',
    });
    expect(sv188.status).toBe(200);
    expect(sv188.body.user.role).toBe('READER');
    expect(sv188.body.user.member_code).toBe('A45288');

    const sv300Locked = await request(app).post('/api/auth/login').send({
      identifier: 'sv300',
      password: 'SinhVien@123',
    });
    expect(sv300Locked.status).toBe(403);
  });

  it('Luồng lưu thông hoàn chỉnh cho người dùng mới: thuthu10 lập phiếu -> sv201 gia hạn -> thuthu10 nhận trả đúng hạn (0đ)', async () => {
    const lib10Token = await loginAs('thuthu10@thanglong.edu.vn', 'ThuThu@123');
    const sv201Token = await loginAs('sv201@thanglong.edu.vn', 'SinhVien@123');

    const usersRes = await request(app)
      .get('/api/users?role=READER')
      .set('Authorization', `Bearer ${lib10Token}`);
    const sv201 = usersRes.body.users.find((u: { username: string }) => u.username === 'sv201');
    expect(sv201).toBeDefined();

    const bookDetail = await request(app).get('/api/books/1');
    const availCopy = bookDetail.body.copies.find((c: { status: string }) => c.status === 'AVAILABLE');
    expect(availCopy).toBeDefined();

    const issueRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${lib10Token}`)
      .send({ readerId: sv201.id, copyId: availCopy.id });
    expect(issueRes.status).toBe(201);
    const loanId = issueRes.body.loan.id as number;

    const myLoans = await request(app)
      .get('/api/loans')
      .set('Authorization', `Bearer ${sv201Token}`);
    expect(myLoans.status).toBe(200);
    expect(myLoans.body.loans.some((l: { id: number }) => l.id === loanId)).toBe(true);

    const renewRes = await request(app)
      .post(`/api/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${sv201Token}`)
      .send({});
    expect(renewRes.status).toBe(200);
    expect(renewRes.body.loan.renew_count).toBe(1);

    const returnRes = await request(app)
      .post(`/api/loans/${loanId}/return`)
      .set('Authorization', `Bearer ${lib10Token}`)
      .send({ condition: 'GOOD' });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.loan.status).toBe('RETURNED');
    expect(returnRes.body.fine).toBeNull();
  });

  it('Kiểm tra đầu vào Zod validation chặn payload sai định dạng (400) trên các endpoint chính', async () => {
    const adminToken = await loginAs('admin@thanglong.edu.vn', 'Admin@123');
    const libToken = await loginAs('thuthu@thanglong.edu.vn', 'ThuThu@123');

    const badReg = await request(app).post('/api/auth/register').send({
      full_name: 'A',
      username: 'invalid user!',
      email: 'not-an-email',
      password: '123',
      confirm_password: '123',
    });
    expect(badReg.status).toBe(400);

    const badBook = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ isbn: '', title: '', author: '', publish_year: 1500, category_id: 1 });
    expect(badBook.status).toBe(400);

    const badLoan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${libToken}`)
      .send({ readerId: -1, copyId: 0 });
    expect(badLoan.status).toBe(400);

    const badUser = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ member_code: 'X', full_name: 'T', email: 'bad', password: '123', role: 'SUPERADMIN' });
    expect(badUser.status).toBe(400);
  });
});
