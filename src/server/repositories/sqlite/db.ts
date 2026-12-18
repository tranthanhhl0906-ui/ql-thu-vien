import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { SCHEMA_PATH } from '../../paths.js';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

export function createDatabase(dbPath: string): DatabaseSyncType {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schemaSql);

  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'username')) {
    db.exec(`
      ALTER TABLE users ADD COLUMN username TEXT;
      UPDATE users
      SET username = LOWER(
        CASE
          WHEN INSTR(email, '@') > 1 THEN SUBSTR(email, 1, INSTR(email, '@') - 1)
          ELSE member_code
        END
      )
      WHERE username IS NULL OR username = '';
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username);
    `);
  }
  if (!userCols.some((c) => c.name === 'card_expires_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN card_expires_at TEXT NOT NULL DEFAULT '2027-12-31';`);
  }
  // Phiên bản token: tăng mỗi khi đổi/đặt lại mật khẩu để vô hiệu hóa các JWT cũ
  if (!userCols.some((c) => c.name === 'token_version')) {
    db.exec(`ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;`);
  }

  const bookCols = db.prepare('PRAGMA table_info(books)').all() as Array<{ name: string }>;
  if (!bookCols.some((c) => c.name === 'cover_url')) {
    db.exec(`ALTER TABLE books ADD COLUMN cover_url TEXT NOT NULL DEFAULT '';`);
  }
  if (!bookCols.some((c) => c.name === 'cover_price')) {
    db.exec(`ALTER TABLE books ADD COLUMN cover_price INTEGER NOT NULL DEFAULT 150000;`);
  }

  // Nâng cấp CHECK constraint cho book_copies (thêm DISPOSED) và loans (thêm REQUESTED/REJECTED, librarian_id NULL,
  // bỏ giới hạn cứng renew_count <= 2 để số lần gia hạn tối đa do system_settings quyết định) nếu DB cũ chưa có
  const copiesMeta = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'book_copies'")
    .get() as { sql?: string } | undefined;
  if (copiesMeta?.sql && !copiesMeta.sql.includes("'DISPOSED'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE book_copies_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          book_id INTEGER NOT NULL,
          barcode TEXT NOT NULL UNIQUE,
          condition TEXT NOT NULL DEFAULT 'GOOD' CHECK (condition IN ('NEW', 'GOOD', 'FAIR', 'DAMAGED')),
          status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BORROWED', 'RESERVED', 'LOST', 'DISPOSED')),
          acquired_at TEXT NOT NULL DEFAULT (date('now')),
          FOREIGN KEY (book_id) REFERENCES books(id) ON UPDATE CASCADE ON DELETE CASCADE
        );
        INSERT INTO book_copies_new (id, book_id, barcode, condition, status, acquired_at)
        SELECT id, book_id, barcode, condition, status, acquired_at FROM book_copies;
        DROP TABLE book_copies;
        ALTER TABLE book_copies_new RENAME TO book_copies;
        CREATE INDEX IF NOT EXISTS idx_book_copies_book_id ON book_copies(book_id);
        CREATE INDEX IF NOT EXISTS idx_book_copies_status ON book_copies(status);
      `);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const loansMeta = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'loans'")
    .get() as { sql?: string } | undefined;
  if (
    loansMeta?.sql &&
    (!loansMeta.sql.includes("'REQUESTED'") || /renew_count\s*<=/.test(loansMeta.sql))
  ) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE loans_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          loan_code TEXT NOT NULL UNIQUE,
          reader_id INTEGER NOT NULL,
          copy_id INTEGER NOT NULL,
          librarian_id INTEGER NULL,
          borrowed_at TEXT NOT NULL,
          due_date TEXT NOT NULL,
          returned_at TEXT,
          renew_count INTEGER NOT NULL DEFAULT 0 CHECK (renew_count >= 0),
          status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('REQUESTED', 'ACTIVE', 'RETURNED', 'REJECTED')),
          note TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (reader_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
          FOREIGN KEY (copy_id) REFERENCES book_copies(id) ON UPDATE CASCADE ON DELETE RESTRICT,
          FOREIGN KEY (librarian_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT
        );
        INSERT INTO loans_new (id, loan_code, reader_id, copy_id, librarian_id, borrowed_at, due_date, returned_at, renew_count, status, note)
        SELECT id, loan_code, reader_id, copy_id, librarian_id, borrowed_at, due_date, returned_at, renew_count, status, note FROM loans;
        DROP TABLE loans;
        ALTER TABLE loans_new RENAME TO loans;
        CREATE INDEX IF NOT EXISTS idx_loans_reader_id ON loans(reader_id);
        CREATE INDEX IF NOT EXISTS idx_loans_copy_id ON loans(copy_id);
        CREATE INDEX IF NOT EXISTS idx_loans_status ON loans(status);
      `);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  return db;
}
