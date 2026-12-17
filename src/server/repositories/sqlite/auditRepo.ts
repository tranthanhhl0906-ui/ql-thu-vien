import { DatabaseSync } from 'node:sqlite';
import { AuditLogRecord, IAuditLogRepository } from '../interfaces.js';

export class SqliteAuditLogRepository implements IAuditLogRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(input: {
    actor_id: number;
    action: string;
    entity_type: string;
    entity_id: number;
    detail: string;
  }): AuditLogRecord {
    const res = this.db
      .prepare(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, detail)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(input.actor_id, input.action, input.entity_type, input.entity_id, input.detail);

    return this.db
      .prepare(
        `SELECT a.*, u.full_name AS actor_name
         FROM audit_logs a
         JOIN users u ON u.id = a.actor_id
         WHERE a.id = ?`
      )
      .get(Number(res.lastInsertRowid)) as unknown as AuditLogRecord;
  }

  listRecent(limit = 10): AuditLogRecord[] {
    return this.db
      .prepare(
        `SELECT a.*, u.full_name AS actor_name
         FROM audit_logs a
         JOIN users u ON u.id = a.actor_id
         ORDER BY a.id DESC
         LIMIT ?`
      )
      .all(limit) as unknown as AuditLogRecord[];
  }
}
