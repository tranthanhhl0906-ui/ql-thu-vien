import { DatabaseSync } from 'node:sqlite';
import { ILoanRepository, LoanRecord, LoanStatus } from '../interfaces.js';

export class SqliteLoanRepository implements ILoanRepository {
  constructor(private readonly db: DatabaseSync) {}

  listLoans(filter?: { readerId?: number; status?: LoanStatus }): LoanRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.readerId) {
      conditions.push('l.reader_id = ?');
      params.push(filter.readerId);
    }
    if (filter?.status) {
      conditions.push('l.status = ?');
      params.push(filter.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        l.*,
        u.full_name AS reader_name,
        u.member_code AS reader_code,
        lib.full_name AS librarian_name,
        bc.book_id AS book_id,
        bc.barcode AS barcode,
        b.title AS book_title,
        b.cover_price AS cover_price
      FROM loans l
      JOIN users u ON u.id = l.reader_id
      LEFT JOIN users lib ON lib.id = l.librarian_id
      JOIN book_copies bc ON bc.id = l.copy_id
      JOIN books b ON b.id = bc.book_id
      ${whereClause}
      ORDER BY l.id DESC
    `;

    return this.db.prepare(sql).all(...params) as unknown as LoanRecord[];
  }

  findById(id: number): LoanRecord | undefined {
    const sql = `
      SELECT
        l.*,
        u.full_name AS reader_name,
        u.member_code AS reader_code,
        lib.full_name AS librarian_name,
        bc.book_id AS book_id,
        bc.barcode AS barcode,
        b.title AS book_title,
        b.cover_price AS cover_price
      FROM loans l
      JOIN users u ON u.id = l.reader_id
      LEFT JOIN users lib ON lib.id = l.librarian_id
      JOIN book_copies bc ON bc.id = l.copy_id
      JOIN books b ON b.id = bc.book_id
      WHERE l.id = ?
    `;
    return this.db.prepare(sql).get(id) as LoanRecord | undefined;
  }

  findActiveByBarcodeOrCode(code: string): LoanRecord | undefined {
    const clean = code.trim();
    if (!clean) return undefined;
    const sql = `
      SELECT
        l.*,
        u.full_name AS reader_name,
        u.member_code AS reader_code,
        lib.full_name AS librarian_name,
        bc.book_id AS book_id,
        bc.barcode AS barcode,
        b.title AS book_title,
        b.cover_price AS cover_price
      FROM loans l
      JOIN users u ON u.id = l.reader_id
      LEFT JOIN users lib ON lib.id = l.librarian_id
      JOIN book_copies bc ON bc.id = l.copy_id
      JOIN books b ON b.id = bc.book_id
      WHERE l.status = 'ACTIVE'
        AND (LOWER(bc.barcode) = LOWER(?) OR LOWER(l.loan_code) = LOWER(?))
      ORDER BY l.id DESC
      LIMIT 1
    `;
    return this.db.prepare(sql).get(clean, clean) as LoanRecord | undefined;
  }

  countActiveByReader(readerId: number): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM loans WHERE reader_id = ? AND status IN ('ACTIVE', 'REQUESTED')")
      .get(readerId) as { cnt: number };
    return Number(row.cnt);
  }

  countOverdueByReader(readerId: number, today: string): number {
    const row = this.db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM loans WHERE reader_id = ? AND status = 'ACTIVE' AND due_date < ?"
      )
      .get(readerId, today) as { cnt: number };
    return Number(row.cnt);
  }

  findStaleRequests(cutoffDate: string): LoanRecord[] {
    return this.db
      .prepare("SELECT * FROM loans WHERE status = 'REQUESTED' AND borrowed_at < ? ORDER BY id ASC")
      .all(cutoffDate) as unknown as LoanRecord[];
  }

  hasActiveLoanForBook(readerId: number, bookId: number): boolean {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM loans l
         JOIN book_copies bc ON bc.id = l.copy_id
         WHERE l.reader_id = ? AND bc.book_id = ? AND l.status IN ('ACTIVE', 'REQUESTED')`
      )
      .get(readerId, bookId) as { cnt: number };
    return Number(row.cnt) > 0;
  }

  create(input: {
    loan_code: string;
    reader_id: number;
    copy_id: number;
    librarian_id: number;
    borrowed_at: string;
    due_date: string;
    note?: string;
  }): LoanRecord {
    const res = this.db
      .prepare(
        `INSERT INTO loans (loan_code, reader_id, copy_id, librarian_id, borrowed_at, due_date, renew_count, status, note)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'ACTIVE', ?)`
      )
      .run(
        input.loan_code,
        input.reader_id,
        input.copy_id,
        input.librarian_id,
        input.borrowed_at,
        input.due_date,
        input.note ?? ''
      );
    return this.findById(Number(res.lastInsertRowid))!;
  }

  createRequest(input: {
    loan_code: string;
    reader_id: number;
    copy_id: number;
    borrowed_at: string;
    due_date: string;
    note?: string;
  }): LoanRecord {
    const res = this.db
      .prepare(
        `INSERT INTO loans (loan_code, reader_id, copy_id, librarian_id, borrowed_at, due_date, renew_count, status, note)
         VALUES (?, ?, ?, NULL, ?, ?, 0, 'REQUESTED', ?)`
      )
      .run(
        input.loan_code,
        input.reader_id,
        input.copy_id,
        input.borrowed_at,
        input.due_date,
        input.note ?? ''
      );
    return this.findById(Number(res.lastInsertRowid))!;
  }

  approveRequest(
    id: number,
    librarianId: number,
    borrowedAt: string,
    dueDate: string
  ): LoanRecord | undefined {
    this.db
      .prepare(
        `UPDATE loans
         SET librarian_id = ?, borrowed_at = ?, due_date = ?, status = 'ACTIVE'
         WHERE id = ?`
      )
      .run(librarianId, borrowedAt, dueDate, id);
    return this.findById(id);
  }

  rejectRequest(
    id: number,
    librarianId: number | null,
    returnedAt: string,
    note?: string
  ): LoanRecord | undefined {
    const existing = this.findById(id);
    this.db
      .prepare(
        `UPDATE loans
         SET librarian_id = COALESCE(?, librarian_id), returned_at = ?, status = 'REJECTED', note = ?
         WHERE id = ?`
      )
      .run(librarianId, returnedAt, note ?? existing?.note ?? '', id);
    return this.findById(id);
  }

  updateRenewal(id: number, newDueDate: string, newRenewCount: number): LoanRecord | undefined {
    this.db
      .prepare('UPDATE loans SET due_date = ?, renew_count = ? WHERE id = ?')
      .run(newDueDate, newRenewCount, id);
    return this.findById(id);
  }

  markReturned(id: number, returnedAt: string): LoanRecord | undefined {
    this.db
      .prepare("UPDATE loans SET returned_at = ?, status = 'RETURNED' WHERE id = ?")
      .run(returnedAt, id);
    return this.findById(id);
  }

  getMaxLoanSequence(year: string): number {
    const rows = this.db
      .prepare('SELECT loan_code FROM loans WHERE loan_code LIKE ?')
      .all(`PM-${year}-%`) as Array<{ loan_code: string }>;
    let max = 0;
    for (const row of rows) {
      const m = /^PM-\d{4}-(\d+)$/.exec(row.loan_code);
      if (m) {
        const n = Number(m[1]);
        if (n > max) max = n;
      }
    }
    return max;
  }

  countTopBorrowedBooks(limit = 5): Array<{ book_id: number; title: string; author: string; borrow_count: number }> {
    return this.db
      .prepare(
        `SELECT b.id AS book_id, b.title, b.author, COUNT(l.id) AS borrow_count
         FROM loans l
         JOIN book_copies bc ON bc.id = l.copy_id
         JOIN books b ON b.id = bc.book_id
         GROUP BY b.id
         ORDER BY borrow_count DESC, b.id ASC
         LIMIT ?`
      )
      .all(limit) as unknown as Array<{ book_id: number; title: string; author: string; borrow_count: number }>;
  }
}
