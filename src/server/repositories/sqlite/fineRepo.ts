import { DatabaseSync } from 'node:sqlite';
import { FineRecord, FineStatus, IFineRepository } from '../interfaces.js';

export class SqliteFineRepository implements IFineRepository {
  constructor(private readonly db: DatabaseSync) {}

  listFines(filter?: { readerId?: number; status?: FineStatus }): FineRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.readerId) {
      conditions.push('l.reader_id = ?');
      params.push(filter.readerId);
    }
    if (filter?.status) {
      conditions.push('f.status = ?');
      params.push(filter.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        f.*,
        l.reader_id AS reader_id,
        l.loan_code AS loan_code,
        u.full_name AS reader_name,
        u.member_code AS reader_code,
        b.title AS book_title
      FROM fines f
      JOIN loans l ON l.id = f.loan_id
      JOIN users u ON u.id = l.reader_id
      JOIN book_copies bc ON bc.id = l.copy_id
      JOIN books b ON b.id = bc.book_id
      ${whereClause}
      ORDER BY f.id DESC
    `;
    return this.db.prepare(sql).all(...params) as unknown as FineRecord[];
  }

  findById(id: number): FineRecord | undefined {
    return this.db
      .prepare(
        `SELECT
           f.*,
           l.reader_id AS reader_id,
           l.loan_code AS loan_code,
           u.full_name AS reader_name,
           u.member_code AS reader_code,
           b.title AS book_title
         FROM fines f
         JOIN loans l ON l.id = f.loan_id
         JOIN users u ON u.id = l.reader_id
         JOIN book_copies bc ON bc.id = l.copy_id
         JOIN books b ON b.id = bc.book_id
         WHERE f.id = ?`
      )
      .get(id) as FineRecord | undefined;
  }

  countUnpaidByReader(readerId: number): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM fines f
         JOIN loans l ON l.id = f.loan_id
         WHERE l.reader_id = ? AND f.status = 'UNPAID'`
      )
      .get(readerId) as { cnt: number };
    return Number(row.cnt);
  }

  create(input: {
    loan_id: number;
    days_late: number;
    amount: number;
    reason: string;
  }): FineRecord {
    const res = this.db
      .prepare(
        `INSERT INTO fines (loan_id, days_late, amount, reason, status)
         VALUES (?, ?, ?, ?, 'UNPAID')`
      )
      .run(input.loan_id, input.days_late, input.amount, input.reason);
    return this.findById(Number(res.lastInsertRowid))!;
  }

  updateStatus(id: number, status: FineStatus, paidAt?: string | null): FineRecord | undefined {
    this.db
      .prepare('UPDATE fines SET status = ?, paid_at = ? WHERE id = ?')
      .run(status, paidAt ?? null, id);
    return this.findById(id);
  }
}
