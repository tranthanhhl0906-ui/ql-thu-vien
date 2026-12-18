import { DatabaseSync } from 'node:sqlite';
import { ISettingsRepository } from '../interfaces.js';

export class SqliteSettingsRepository implements ISettingsRepository {
  constructor(private readonly db: DatabaseSync) {}

  getAll(): Record<string, string> {
    const rows = this.db
      .prepare('SELECT key, value FROM system_settings')
      .all() as Array<{ key: string; value: string }>;
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  }

  setMany(entries: Record<string, string>): void {
    const stmt = this.db.prepare(
      `INSERT INTO system_settings (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    );
    for (const [key, value] of Object.entries(entries)) {
      stmt.run(key, value);
    }
  }
}
