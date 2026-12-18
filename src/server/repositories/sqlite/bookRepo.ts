import { DatabaseSync } from 'node:sqlite';
import {
  BookCopyRecord,
  BookRecord,
  CategoryRecord,
  CopyCondition,
  CopyStatus,
  IBookRepository,
} from '../interfaces.js';

export class SqliteBookRepository implements IBookRepository {
  constructor(private readonly db: DatabaseSync) {}

  listCategories(): CategoryRecord[] {
    return this.db
      .prepare('SELECT * FROM categories ORDER BY id ASC')
      .all() as unknown as CategoryRecord[];
  }

  findCategoryByCode(code: string): CategoryRecord | undefined {
    return this.db
      .prepare('SELECT * FROM categories WHERE UPPER(code) = UPPER(?)')
      .get(code) as CategoryRecord | undefined;
  }

  createCategory(input: { code: string; name: string; description: string }): CategoryRecord {
    const res = this.db
      .prepare('INSERT INTO categories (code, name, description) VALUES (?, ?, ?)')
      .run(input.code, input.name, input.description);
    return this.db
      .prepare('SELECT * FROM categories WHERE id = ?')
      .get(Number(res.lastInsertRowid)) as unknown as CategoryRecord;
  }

  searchBooks(query?: string, categoryId?: number): BookRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query && query.trim().length > 0) {
      const pattern = `%${query.trim()}%`;
      conditions.push('(b.title LIKE ? OR b.author LIKE ? OR b.isbn LIKE ?)');
      params.push(pattern, pattern, pattern);
    }

    if (categoryId) {
      conditions.push('b.category_id = ?');
      params.push(categoryId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        b.*,
        c.name AS category_name,
        COUNT(bc.id) AS total_copies,
        COALESCE(SUM(CASE WHEN bc.status = 'AVAILABLE' AND bc.condition <> 'DAMAGED' THEN 1 ELSE 0 END), 0) AS available_copies
      FROM books b
      JOIN categories c ON c.id = b.category_id
      LEFT JOIN book_copies bc ON bc.book_id = b.id
      ${whereClause}
      GROUP BY b.id
      ORDER BY b.id ASC
    `;

    return this.db.prepare(sql).all(...params) as unknown as BookRecord[];
  }

  findBookById(id: number): BookRecord | undefined {
    const sql = `
      SELECT
        b.*,
        c.name AS category_name,
        COUNT(bc.id) AS total_copies,
        COALESCE(SUM(CASE WHEN bc.status = 'AVAILABLE' AND bc.condition <> 'DAMAGED' THEN 1 ELSE 0 END), 0) AS available_copies
      FROM books b
      JOIN categories c ON c.id = b.category_id
      LEFT JOIN book_copies bc ON bc.book_id = b.id
      WHERE b.id = ?
      GROUP BY b.id
    `;
    return this.db.prepare(sql).get(id) as BookRecord | undefined;
  }

  findBookByIsbn(isbn: string): BookRecord | undefined {
    return this.db.prepare('SELECT * FROM books WHERE isbn = ?').get(isbn) as BookRecord | undefined;
  }

  createBook(input: {
    isbn: string;
    title: string;
    author: string;
    publisher: string;
    publish_year: number;
    category_id: number;
    shelf_location: string;
    description: string;
    cover_color: string;
    cover_url?: string;
    cover_price?: number;
  }): BookRecord {
    const rawCoverUrl = input.cover_url?.trim() ?? '';
    const res = this.db
      .prepare(
        `INSERT INTO books (isbn, title, author, publisher, publish_year, category_id, shelf_location, description, cover_color, cover_url, cover_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.isbn,
        input.title,
        input.author,
        input.publisher,
        input.publish_year,
        input.category_id,
        input.shelf_location,
        input.description,
        input.cover_color,
        rawCoverUrl,
        input.cover_price ?? 150_000
      );
    const newId = Number(res.lastInsertRowid);
    if (!rawCoverUrl) {
      this.db.prepare('UPDATE books SET cover_url = ? WHERE id = ?').run(`/api/books/${newId}/cover.svg`, newId);
    }
    return this.findBookById(newId)!;
  }

  updateBook(
    id: number,
    input: Partial<{
      title: string;
      author: string;
      publisher: string;
      publish_year: number;
      category_id: number;
      shelf_location: string;
      description: string;
      cover_color: string;
      cover_url: string;
      cover_price: number;
    }>
  ): BookRecord | undefined {
    const existing = this.findBookById(id);
    if (!existing) return undefined;

    this.db
      .prepare(
        `UPDATE books
         SET title = ?, author = ?, publisher = ?, publish_year = ?, category_id = ?,
             shelf_location = ?, description = ?, cover_color = ?, cover_url = ?, cover_price = ?
         WHERE id = ?`
      )
      .run(
        input.title ?? existing.title,
        input.author ?? existing.author,
        input.publisher ?? existing.publisher,
        input.publish_year ?? existing.publish_year,
        input.category_id ?? existing.category_id,
        input.shelf_location ?? existing.shelf_location,
        input.description ?? existing.description,
        input.cover_color ?? existing.cover_color,
        input.cover_url ?? existing.cover_url ?? '',
        input.cover_price ?? existing.cover_price ?? 150_000,
        id
      );
    return this.findBookById(id);
  }

  hasLoansOrActiveReservations(bookId: number): boolean {
    const loanRow = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM loans l
         JOIN book_copies bc ON bc.id = l.copy_id
         WHERE bc.book_id = ?`
      )
      .get(bookId) as { cnt: number };
    if (Number(loanRow.cnt) > 0) return true;

    const resRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM reservations WHERE book_id = ?')
      .get(bookId) as { cnt: number };
    return Number(resRow.cnt) > 0;
  }

  deleteBook(id: number): boolean {
    const res = this.db.prepare('DELETE FROM books WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  listCopiesByBookId(bookId: number): BookCopyRecord[] {
    return this.db
      .prepare(
        `SELECT bc.*, b.title AS book_title
         FROM book_copies bc
         JOIN books b ON b.id = bc.book_id
         WHERE bc.book_id = ?
         ORDER BY bc.id ASC`
      )
      .all(bookId) as unknown as BookCopyRecord[];
  }

  findCopyById(copyId: number): BookCopyRecord | undefined {
    return this.db
      .prepare(
        `SELECT bc.*, b.title AS book_title
         FROM book_copies bc
         JOIN books b ON b.id = bc.book_id
         WHERE bc.id = ?`
      )
      .get(copyId) as BookCopyRecord | undefined;
  }

  findCopyByBarcode(barcode: string): BookCopyRecord | undefined {
    return this.db
      .prepare('SELECT * FROM book_copies WHERE barcode = ?')
      .get(barcode) as BookCopyRecord | undefined;
  }

  createCopy(input: {
    book_id: number;
    barcode: string;
    condition: CopyCondition;
  }): BookCopyRecord {
    const res = this.db
      .prepare(
        `INSERT INTO book_copies (book_id, barcode, condition, status)
         VALUES (?, ?, ?, 'AVAILABLE')`
      )
      .run(input.book_id, input.barcode, input.condition);
    return this.findCopyById(Number(res.lastInsertRowid))!;
  }

  getMaxBarcodeSequence(): number {
    const rows = this.db
      .prepare("SELECT barcode FROM book_copies WHERE barcode LIKE 'TLU-BK-%'")
      .all() as Array<{ barcode: string }>;
    let max = 0;
    for (const row of rows) {
      const m = /^TLU-BK-(\d+)$/.exec(row.barcode);
      if (m) {
        const n = Number(m[1]);
        if (n > max) max = n;
      }
    }
    return max;
  }

  updateCopyStatus(copyId: number, status: CopyStatus, condition?: CopyCondition): void {
    if (condition) {
      this.db
        .prepare('UPDATE book_copies SET status = ?, condition = ? WHERE id = ?')
        .run(status, condition, copyId);
    } else {
      this.db.prepare('UPDATE book_copies SET status = ? WHERE id = ?').run(status, copyId);
    }
  }
}
