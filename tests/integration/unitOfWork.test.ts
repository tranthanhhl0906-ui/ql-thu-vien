import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { createDatabase } from '../../src/server/repositories/sqlite/db.js';
import { seedDatabase } from '../../src/server/repositories/sqlite/seed.js';
import { SqliteUnitOfWork } from '../../src/server/repositories/sqlite/unitOfWork.js';

describe('SqliteUnitOfWork — Đảm bảo tính nguyên tử (Transaction)', () => {
  let db: DatabaseSync;
  let uow: SqliteUnitOfWork;

  beforeEach(() => {
    db = createDatabase(':memory:');
    seedDatabase(db);
    uow = new SqliteUnitOfWork(db);
  });

  afterEach(() => {
    db.close();
  });

  it('rollback toàn bộ thay đổi khi có ngoại lệ bên trong runInTransaction', () => {
    expect(() =>
      uow.runInTransaction(() => {
        db.prepare("INSERT INTO categories (code, name, description) VALUES ('TEST_RB', 'Test Rollback', '')").run();
        throw new Error('Simulated failure');
      })
    ).toThrow('Simulated failure');

    const row = db.prepare("SELECT * FROM categories WHERE code = 'TEST_RB'").get();
    expect(row).toBeUndefined();
  });

  it('commit dữ liệu thành công (kể cả transaction lồng nhau) khi không có lỗi', () => {
    uow.runInTransaction(() => {
      db.prepare("INSERT INTO categories (code, name, description) VALUES ('TEST_OK1', 'Test Commit 1', '')").run();
      uow.runInTransaction(() => {
        db.prepare("INSERT INTO categories (code, name, description) VALUES ('TEST_OK2', 'Test Commit 2', '')").run();
      });
    });

    const row1 = db.prepare("SELECT * FROM categories WHERE code = 'TEST_OK1'").get();
    const row2 = db.prepare("SELECT * FROM categories WHERE code = 'TEST_OK2'").get();
    expect(row1).toBeDefined();
    expect(row2).toBeDefined();
  });
});
