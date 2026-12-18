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
});
