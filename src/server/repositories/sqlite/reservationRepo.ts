import { DatabaseSync } from 'node:sqlite';
import { IReservationRepository, ReservationRecord, ReservationStatus } from '../interfaces.js';

export class SqliteReservationRepository implements IReservationRepository {
  constructor(private readonly db: DatabaseSync) {}

  listReservations(filter?: { readerId?: number; bookId?: number }): ReservationRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filter?.readerId) {
      conditions.push('r.reader_id = ?');
      params.push(filter.readerId);
    }
    if (filter?.bookId) {
      conditions.push('r.book_id = ?');
      params.push(filter.bookId);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        r.*,
        u.full_name AS reader_name,
        u.member_code AS reader_code,
        b.title AS book_title,
        b.isbn AS isbn
      FROM reservations r
      JOIN users u ON u.id = r.reader_id
      JOIN books b ON b.id = r.book_id
      ${whereClause}
      ORDER BY r.id DESC
    `;
    return this.db.prepare(sql).all(...params) as unknown as ReservationRecord[];
  }

  findById(id: number): ReservationRecord | undefined {
    return this.db
      .prepare(
        `SELECT r.*, u.full_name AS reader_name, u.member_code AS reader_code, b.title AS book_title, b.isbn AS isbn
         FROM reservations r
         JOIN users u ON u.id = r.reader_id
         JOIN books b ON b.id = r.book_id
         WHERE r.id = ?`
      )
      .get(id) as ReservationRecord | undefined;
  }

  countActiveByReader(readerId: number): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM reservations WHERE reader_id = ? AND status IN ('PENDING', 'READY')")
      .get(readerId) as { cnt: number };
    return Number(row.cnt);
  }

  hasActiveReservationForBook(bookId: number): boolean {
    const row = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM reservations WHERE book_id = ? AND status IN ('PENDING', 'READY')")
      .get(bookId) as { cnt: number };
    return Number(row.cnt) > 0;
  }

  hasReaderActiveReservationForBook(readerId: number, bookId: number): boolean {
    const row = this.db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM reservations WHERE reader_id = ? AND book_id = ? AND status IN ('PENDING', 'READY')"
      )
      .get(readerId, bookId) as { cnt: number };
    return Number(row.cnt) > 0;
  }

  findOldestPendingByBook(bookId: number): ReservationRecord | undefined {
    return this.db
      .prepare(
        "SELECT * FROM reservations WHERE book_id = ? AND status = 'PENDING' ORDER BY id ASC LIMIT 1"
      )
      .get(bookId) as ReservationRecord | undefined;
  }

  findReadyByReaderAndBook(readerId: number, bookId: number): ReservationRecord | undefined {
    return this.db
      .prepare(
        "SELECT * FROM reservations WHERE reader_id = ? AND book_id = ? AND status = 'READY' ORDER BY id ASC LIMIT 1"
      )
      .get(readerId, bookId) as ReservationRecord | undefined;
  }

  create(input: {
    reader_id: number;
    book_id: number;
    reserved_at: string;
    expires_at: string;
  }): ReservationRecord {
    const res = this.db
      .prepare(
        `INSERT INTO reservations (reader_id, book_id, reserved_at, expires_at, status)
         VALUES (?, ?, ?, ?, 'PENDING')`
      )
      .run(input.reader_id, input.book_id, input.reserved_at, input.expires_at);
    return this.findById(Number(res.lastInsertRowid))!;
  }

  updateStatus(
    id: number,
    status: ReservationStatus,
    expiresAt?: string
  ): ReservationRecord | undefined {
    if (expiresAt) {
      this.db
        .prepare('UPDATE reservations SET status = ?, expires_at = ? WHERE id = ?')
        .run(status, expiresAt, id);
    } else {
      this.db.prepare('UPDATE reservations SET status = ? WHERE id = ?').run(status, id);
    }
    return this.findById(id);
  }
}
