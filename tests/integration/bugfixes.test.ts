import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/server/app.js';
import { getTodayIso } from '../../src/server/domain/dateUtils.js';
import { addDaysIso } from '../../src/server/domain/loanPolicy.js';
import { createDatabase } from '../../src/server/repositories/sqlite/db.js';
import { seedDatabase } from '../../src/server/repositories/sqlite/seed.js';

// Vite không phân giải được 'node:sqlite' khi import trực tiếp lúc chạy test
const { DatabaseSync: SqliteDatabase } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

describe('Hồi quy các lỗi đã sửa (v1.3.1)', () => {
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

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  function readerId(username: string): number {
    return (db.prepare('SELECT id FROM users WHERE username = ?').get(username) as { id: number }).id;
  }

  /** Bản sao AVAILABLE của một đầu sách không có ai đặt trước. */
  function freeCopy(): { copyId: number; bookId: number; barcode: string } {
    const row = db
      .prepare(
        `SELECT bc.id AS copyId, bc.book_id AS bookId, bc.barcode AS barcode
         FROM book_copies bc
         WHERE bc.status = 'AVAILABLE' AND bc.condition <> 'DAMAGED'
           AND bc.book_id NOT IN (SELECT book_id FROM reservations WHERE status IN ('PENDING', 'READY'))
         ORDER BY bc.id DESC LIMIT 1`
      )
      .get() as { copyId: number; bookId: number; barcode: string };
    return row;
  }

  it('Gia hạn bỏ qua ngày "today" do client gửi: phiếu quá hạn vẫn bị từ chối', async () => {
    const sv = await loginAs('sv01', 'SinhVien@123');
    const loans = (await request(app).get('/api/loans').set(auth(sv))).body.loans;
    const overdue = loans.find(
      (l: { status: string; due_date: string }) => l.status === 'ACTIVE' && l.due_date < getTodayIso()
    );
    expect(overdue).toBeDefined();

    const res = await request(app)
      .post(`/api/loans/${overdue.id}/renew`)
      .set(auth(sv))
      .send({ today: '2000-01-01' });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('quá hạn');
  });

  it('Số lần gia hạn tối đa theo cấu hình (> 2) không còn gây lỗi 500 do ràng buộc CSDL', async () => {
    const admin = await loginAs('admin', 'Admin@123');
    const lib = await loginAs('thuthu', 'ThuThu@123');
    const sv = await loginAs('sv02', 'SinhVien@123');

    const put = await request(app).put('/api/settings').set(auth(admin)).send({ max_renew_count: 4 });
    expect(put.status).toBe(200);

    const { copyId } = freeCopy();
    const issue = await request(app)
      .post('/api/loans')
      .set(auth(lib))
      .send({ readerId: readerId('sv02'), copyId });
    expect(issue.status).toBe(201);

    for (let i = 1; i <= 4; i++) {
      const r = await request(app).post(`/api/loans/${issue.body.loan.id}/renew`).set(auth(sv)).send({});
      expect(r.status).toBe(200);
      expect(r.body.loan.renew_count).toBe(i);
    }
    const fifth = await request(app).post(`/api/loans/${issue.body.loan.id}/renew`).set(auth(sv)).send({});
    expect(fifth.status).toBe(400);
    expect(fifth.body.error).toContain('tối đa 4');
  });

  it('Nâng cấp CSDL cũ: bỏ ràng buộc cứng renew_count <= 2 trên bảng loans', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'qltv-')), 'old.db');
    const old = new SqliteDatabase(file);
    old.exec(`CREATE TABLE loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT, loan_code TEXT NOT NULL UNIQUE, reader_id INTEGER NOT NULL,
      copy_id INTEGER NOT NULL, librarian_id INTEGER NULL, borrowed_at TEXT NOT NULL, due_date TEXT NOT NULL,
      returned_at TEXT, renew_count INTEGER NOT NULL DEFAULT 0 CHECK (renew_count >= 0 AND renew_count <= 2),
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('REQUESTED', 'ACTIVE', 'RETURNED', 'REJECTED')),
      note TEXT NOT NULL DEFAULT '')`);
    old.close();

    const upgraded = createDatabase(file);
    const sql = (
      upgraded.prepare("SELECT sql FROM sqlite_master WHERE name = 'loans'").get() as { sql: string }
    ).sql;
    upgraded.close();
    expect(sql).not.toMatch(/renew_count\s*<=/);
  });

  it('Kiểm tra ngày tháng: ngày không tồn tại, ngày tương lai, ngày trả trước ngày mượn đều bị từ chối 400', async () => {
    const lib = await loginAs('thuthu', 'ThuThu@123');
    const { copyId } = freeCopy();
    const sv02 = readerId('sv02');

    const invalid = await request(app)
      .post('/api/loans')
      .set(auth(lib))
      .send({ readerId: sv02, copyId, borrowDate: '2026-02-31' });
    expect(invalid.status).toBe(400);

    const future = await request(app)
      .post('/api/loans')
      .set(auth(lib))
      .send({ readerId: sv02, copyId, borrowDate: addDaysIso(getTodayIso(), 5) });
    expect(future.status).toBe(400);

    const borrowDate = addDaysIso(getTodayIso(), -2);
    const issue = await request(app)
      .post('/api/loans')
      .set(auth(lib))
      .send({ readerId: sv02, copyId, borrowDate });
    expect(issue.status).toBe(201);

    const early = await request(app)
      .post(`/api/loans/${issue.body.loan.id}/return`)
      .set(auth(lib))
      .send({ returnDate: addDaysIso(borrowDate, -1) });
    expect(early.status).toBe(400);
    expect(early.body.error).toContain('trước ngày mượn');

    const badPreview = await request(app)
      .get(`/api/loans/${issue.body.loan.id}/return-preview?returnDate=abc`)
      .set(auth(lib));
    expect(badPreview.status).toBe(400);
  });

  it('Tham số lọc và id không hợp lệ trả 400 thay vì bị dùng thẳng', async () => {
    const lib = await loginAs('thuthu', 'ThuThu@123');
    expect((await request(app).get('/api/loans?status=HACKED').set(auth(lib))).status).toBe(400);
    expect((await request(app).get('/api/fines?status=x').set(auth(lib))).status).toBe(400);
    expect((await request(app).get('/api/users?role=ROOT').set(auth(lib))).status).toBe(400);
    expect((await request(app).get('/api/books/abc')).status).toBe(400);
  });

  it('Đăng nhập: sai mật khẩu với tài khoản bị khóa không tiết lộ trạng thái khóa', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ username: 'sv15', password: 'sai-mat-khau' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).not.toContain('khóa');

    const right = await request(app).post('/api/auth/login').send({ username: 'sv15', password: 'SinhVien@123' });
    expect(right.status).toBe(403);
  });

  it('Đăng nhập sai quá 5 lần bị chặn tạm thời (429), kể cả khi nhập đúng mật khẩu ngay sau đó', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await request(app).post('/api/auth/login').send({ username: 'sv03', password: 'sai' });
      expect(r.status).toBe(401);
    }
    const blocked = await request(app).post('/api/auth/login').send({ username: 'sv03', password: 'SinhVien@123' });
    expect(blocked.status).toBe(429);

    // Tài khoản khác không bị ảnh hưởng
    await loginAs('sv04', 'SinhVien@123');
  });

  it('Đổi mật khẩu thu hồi token cũ và cấp token mới', async () => {
    const oldToken = await loginAs('sv05', 'SinhVien@123');
    const change = await request(app)
      .post('/api/auth/change-password')
      .set(auth(oldToken))
      .send({ current_password: 'SinhVien@123', new_password: 'MatKhauMoi@1', confirm_password: 'MatKhauMoi@1' });
    expect(change.status).toBe(200);
    expect(typeof change.body.token).toBe('string');

    expect((await request(app).get('/api/auth/me').set(auth(oldToken))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth(change.body.token))).status).toBe(200);
  });

  it('Admin đặt lại mật khẩu làm phiên cũ của người dùng hết hiệu lực', async () => {
    const admin = await loginAs('admin', 'Admin@123');
    const svToken = await loginAs('sv06', 'SinhVien@123');
    const reset = await request(app)
      .post(`/api/users/${readerId('sv06')}/reset-password`)
      .set(auth(admin))
      .send({ password: 'DatLai@123' });
    expect(reset.status).toBe(200);
    expect((await request(app).get('/api/loans').set(auth(svToken))).status).toBe(401);
  });

  it('Chỉ Bạn đọc được đặt trước; bạn đọc còn phí phạt bị chặn đặt trước', async () => {
    const lib = await loginAs('thuthu', 'ThuThu@123');
    const res = await request(app).post('/api/reservations').set(auth(lib)).send({ bookId: 1 });
    expect(res.status).toBe(403);

    // sv08 đang có phí phạt UNPAID trong dữ liệu mẫu
    const sv08 = await loginAs('sv08', 'SinhVien@123');
    const unavailable = db
      .prepare(
        `SELECT b.id FROM books b WHERE NOT EXISTS
           (SELECT 1 FROM book_copies bc WHERE bc.book_id = b.id AND bc.status = 'AVAILABLE')
         LIMIT 1`
      )
      .get() as { id: number } | undefined;
    const bookId = unavailable?.id ?? 1;
    const blocked = await request(app).post('/api/reservations').set(auth(sv08)).send({ bookId });
    expect(blocked.status).toBe(400);
    expect(blocked.body.error).toContain('phí phạt');
  });

  it('Yêu cầu mượn online quá 3 ngày chưa duyệt tự động bị hủy và trả bản sao về kệ', async () => {
    const sv = await loginAs('sv02', 'SinhVien@123');
    const { bookId, copyId } = freeCopy();
    const req = await request(app).post('/api/loans/request').set(auth(sv)).send({ bookId });
    expect(req.status).toBe(201);
    expect(req.body.loan.status).toBe('REQUESTED');

    db.prepare('UPDATE loans SET borrowed_at = ? WHERE id = ?').run(
      addDaysIso(getTodayIso(), -4),
      req.body.loan.id
    );

    const loans = (await request(app).get('/api/loans').set(auth(sv))).body.loans;
    const updated = loans.find((l: { id: number }) => l.id === req.body.loan.id);
    expect(updated.status).toBe('REJECTED');
    expect(updated.note).toContain('Tự động hủy');
    const copy = db.prepare('SELECT status FROM book_copies WHERE id = ?').get(copyId) as { status: string };
    expect(copy.status).toBe('AVAILABLE');
  });

  it('Duyệt yêu cầu mượn kiểm tra lại điều kiện (thẻ hết hạn sau khi gửi yêu cầu)', async () => {
    const sv = await loginAs('sv02', 'SinhVien@123');
    const lib = await loginAs('thuthu', 'ThuThu@123');
    const { bookId } = freeCopy();
    const req = await request(app).post('/api/loans/request').set(auth(sv)).send({ bookId });
    expect(req.status).toBe(201);

    db.prepare('UPDATE users SET card_expires_at = ? WHERE username = ?').run(
      addDaysIso(getTodayIso(), -1),
      'sv02'
    );
    const approve = await request(app).post(`/api/loans/${req.body.loan.id}/approve`).set(auth(lib));
    expect(approve.status).toBe(400);
    expect(approve.body.error).toContain('hết hạn');
  });

  it('Bản sao trả về với tình trạng DAMAGED không được tính khả dụng và không thể cho mượn', async () => {
    const lib = await loginAs('thuthu', 'ThuThu@123');
    const { copyId, bookId } = freeCopy();
    const before = Number((await request(app).get(`/api/books/${bookId}`)).body.book.available_copies);

    const issue = await request(app)
      .post('/api/loans')
      .set(auth(lib))
      .send({ readerId: readerId('sv02'), copyId });
    expect(issue.status).toBe(201);
    const ret = await request(app)
      .post(`/api/loans/${issue.body.loan.id}/return`)
      .set(auth(lib))
      .send({ condition: 'DAMAGED', damageCompensationPct: 10 });
    expect(ret.status).toBe(200);

    const after = Number((await request(app).get(`/api/books/${bookId}`)).body.book.available_copies);
    expect(after).toBe(before - 1);

    const reissue = await request(app)
      .post('/api/loans')
      .set(auth(lib))
      .send({ readerId: readerId('sv03'), copyId });
    expect(reissue.status).toBe(400);
    expect(reissue.body.error).toContain('hư hỏng');

    // Sửa xong (GOOD) thì bản sao trở lại khả dụng
    const repaired = await request(app).patch(`/api/books/copies/${copyId}`).set(auth(lib)).send({ condition: 'GOOD' });
    expect(repaired.status).toBe(200);
    expect(Number((await request(app).get(`/api/books/${bookId}`)).body.book.available_copies)).toBe(before);
  });

  it('Xuất CSV vô hiệu hóa công thức Excel trong dữ liệu người dùng nhập', async () => {
    db.prepare('UPDATE users SET full_name = ? WHERE username = ?').run('=HYPERLINK("http://x")', 'sv01');
    const lib = await loginAs('thuthu', 'ThuThu@123');
    const csv = await request(app).get('/api/reports/export-csv').set(auth(lib));
    expect(csv.status).toBe(200);
    expect(csv.text).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv.text).not.toMatch(/,=HYPERLINK/);
  });

  it('API không tồn tại trả JSON 404; JSON sai cú pháp trả 400', async () => {
    const nf = await request(app).get('/api/khong-ton-tai');
    expect(nf.status).toBe(404);
    expect(nf.headers['content-type']).toContain('application/json');

    const bad = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username": ');
    expect(bad.status).toBe(400);
    expect(bad.body.error).toContain('JSON');
  });

  it('Sao lưu đầy đủ rồi khôi phục: dữ liệu trở về như cũ, mật khẩu giữ nguyên, phiên cũ bị thu hồi', async () => {
    const admin = await loginAs('admin', 'Admin@123');
    // Nhật ký BACKUP_SYSTEM được ghi sau khi xuất, nên bản sao lưu chứa toàn bộ nhật ký trước đó
    const auditCount = (db.prepare('SELECT COUNT(*) AS c FROM audit_logs').get() as { c: number }).c;
    const backup = await request(app).get('/api/settings/backup').set(auth(admin));
    expect(backup.status).toBe(200);
    expect(backup.body.format_version).toBe(2);
    expect(JSON.stringify(backup.body)).not.toContain('password_hash');
    expect(backup.body.audit_logs.length).toBe(auditCount);

    const newCat = await request(app)
      .post('/api/books/categories')
      .set(auth(admin))
      .send({ code: 'TMP', name: 'Thể loại tạm' });
    expect(newCat.status).toBe(201);

    const restore = await request(app).post('/api/settings/restore').set(auth(admin)).send(backup.body);
    expect(restore.status).toBe(200);
    expect(restore.body.restored.users).toBe(320);
    expect(restore.body.usersNeedingPasswordReset).toEqual([]);

    const cats = (await request(app).get('/api/books/categories')).body.categories;
    expect(cats.some((c: { code: string }) => c.code === 'TMP')).toBe(false);

    expect((await request(app).get('/api/settings').set(auth(admin))).status).toBe(401);
    await loginAs('admin', 'Admin@123');
    await loginAs('sv01', 'SinhVien@123');
  });

  it('Khôi phục từ file sai định dạng bị từ chối và không làm thay đổi dữ liệu', async () => {
    const admin = await loginAs('admin', 'Admin@123');
    const usersBefore = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;

    const wrong = await request(app)
      .post('/api/settings/restore')
      .set(auth(admin))
      .send({ service: 'QLThuVien', format_version: 1, users: [] });
    expect(wrong.status).toBe(400);

    const backup = (await request(app).get('/api/settings/backup').set(auth(admin))).body;
    const noAdmin = { ...backup, users: backup.users.filter((u: { role: string }) => u.role !== 'ADMIN') };
    const rejected = await request(app).post('/api/settings/restore').set(auth(admin)).send(noAdmin);
    expect(rejected.status).toBe(400);

    const usersAfter = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
    expect(usersAfter).toBe(usersBefore);
    expect((await request(app).get('/api/settings').set(auth(admin))).status).toBe(200);

    const lib = await loginAs('thuthu', 'ThuThu@123');
    expect((await request(app).post('/api/settings/restore').set(auth(lib)).send(backup)).status).toBe(403);
  });
});
