import { DatabaseSync } from 'node:sqlite';
import { IUserRepository, UserRecord, UserRole, UserStatus } from '../interfaces.js';

export class SqliteUserRepository implements IUserRepository {
  constructor(private readonly db: DatabaseSync) {}

  findByEmail(email: string): UserRecord | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email);
    return row as UserRecord | undefined;
  }

  findById(id: number): UserRecord | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return row as UserRecord | undefined;
  }

  findAll(role?: UserRole): UserRecord[] {
    if (role) {
      return this.db
        .prepare('SELECT * FROM users WHERE role = ? ORDER BY id ASC')
        .all(role) as unknown as UserRecord[];
    }
    return this.db.prepare('SELECT * FROM users ORDER BY id ASC').all() as unknown as UserRecord[];
  }

  create(input: Omit<UserRecord, 'id' | 'created_at'>): UserRecord {
    const res = this.db
      .prepare(
        `INSERT INTO users (member_code, full_name, email, password_hash, role, phone, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.member_code,
        input.full_name,
        input.email,
        input.password_hash,
        input.role,
        input.phone,
        input.status
      );
    return this.findById(Number(res.lastInsertRowid))!;
  }

  updateStatus(id: number, status: UserStatus): UserRecord | undefined {
    this.db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
    return this.findById(id);
  }
}
