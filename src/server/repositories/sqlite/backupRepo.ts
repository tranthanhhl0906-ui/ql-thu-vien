import { DatabaseSync } from 'node:sqlite';
import {
  BACKUP_TABLES,
  BackupTableName,
  BackupTables,
  IBackupRepository,
} from '../interfaces.js';

type Primitive = string | number | null;

/**
 * Xuất/nhập nguyên trạng toàn bộ 9 bảng phục vụ sao lưu & khôi phục.
 * Không bao giờ xuất cột password_hash (chống lộ mật khẩu đã băm).
 */
export class SqliteBackupRepository implements IBackupRepository {
  constructor(private readonly db: DatabaseSync) {}

  private columnsOf(table: BackupTableName): string[] {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    return cols.map((c) => c.name);
  }

  exportTables(): BackupTables {
    const result = {} as BackupTables;
    for (const table of BACKUP_TABLES) {
      const cols = this.columnsOf(table).filter((c) => c !== 'password_hash');
      const orderBy = table === 'system_settings' ? 'key' : 'id';
      result[table] = this.db
        .prepare(`SELECT ${cols.join(', ')} FROM ${table} ORDER BY ${orderBy}`)
        .all() as Array<Record<string, Primitive>>;
    }
    return result;
  }

  listPasswordState(): Array<{ id: number; password_hash: string; token_version: number }> {
    return this.db
      .prepare('SELECT id, password_hash, token_version FROM users')
      .all() as Array<{ id: number; password_hash: string; token_version: number }>;
  }

  /**
   * Thay toàn bộ dữ liệu bằng bản sao lưu. Phải được gọi bên trong một giao dịch (UnitOfWork):
   * nếu có lỗi, toàn bộ thao tác được hoàn tác.
   */
  replaceAll(tables: BackupTables, resolveUserSecrets: (userId: number) => { password_hash: string; token_version: number }): void {
    // Kiểm tra khóa ngoại tại thời điểm COMMIT thay vì từng câu lệnh (thứ tự chèn không gây lỗi giả)
    this.db.exec('PRAGMA defer_foreign_keys = ON;');

    for (const table of [...BACKUP_TABLES].reverse()) {
      this.db.exec(`DELETE FROM ${table};`);
    }

    for (const table of BACKUP_TABLES) {
      const allowed = new Set(this.columnsOf(table));
      for (const row of tables[table]) {
        const data: Record<string, Primitive> = {};
        for (const [key, value] of Object.entries(row)) {
          if (key === 'password_hash' || key === 'token_version' || !allowed.has(key)) continue;
          data[key] = value;
        }
        if (table === 'users') {
          const secrets = resolveUserSecrets(Number(row.id));
          data.password_hash = secrets.password_hash;
          data.token_version = secrets.token_version;
        }
        const cols = Object.keys(data);
        if (cols.length === 0) continue;
        this.db
          .prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
          .run(...cols.map((c) => data[c]));
      }
    }
  }
}
