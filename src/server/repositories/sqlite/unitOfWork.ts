import { DatabaseSync } from 'node:sqlite';
import { IUnitOfWork } from '../interfaces.js';

export class SqliteUnitOfWork implements IUnitOfWork {
  private depth = 0;

  constructor(private readonly db: DatabaseSync) {}

  runInTransaction<T>(fn: () => T): T {
    const isOuter = this.depth === 0;
    if (isOuter) {
      this.db.exec('BEGIN IMMEDIATE');
    }
    this.depth++;
    try {
      const result = fn();
      if (isOuter) {
        this.db.exec('COMMIT');
      }
      return result;
    } catch (err) {
      if (isOuter) {
        try {
          this.db.exec('ROLLBACK');
        } catch {
          // ignore rollback error if transaction already aborted
        }
      }
      throw err;
    } finally {
      this.depth--;
    }
  }
}
