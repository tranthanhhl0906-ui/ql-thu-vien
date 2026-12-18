import { DatabaseSync } from 'node:sqlite';
import {
  IUserRepository,
  PublicUserRecord,
  UserRecord,
  UserRole,
  UserStatus,
} from '../interfaces.js';

const PUBLIC_COLS =
  'id, username, member_code, full_name, email, role, phone, status, card_expires_at, token_version, created_at';
const AUTH_COLS =
  'id, username, member_code, full_name, email, password_hash, role, phone, status, card_expires_at, token_version, created_at';

export class SqliteUserRepository implements IUserRepository {
  constructor(private readonly db: DatabaseSync) {}

  findAuthByIdentifier(identifier: string): UserRecord | undefined {
    const row = this.db
      .prepare(
        `SELECT ${AUTH_COLS} FROM users
         WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) OR LOWER(member_code) = LOWER(?)
         LIMIT 1`
      )
      .get(identifier, identifier, identifier);
    return row as UserRecord | undefined;
  }

  findByUsername(username: string): PublicUserRecord | undefined {
    const row = this.db
      .prepare(`SELECT ${PUBLIC_COLS} FROM users WHERE LOWER(username) = LOWER(?)`)
      .get(username);
    return row as PublicUserRecord | undefined;
  }

  findByEmail(email: string): PublicUserRecord | undefined {
    const row = this.db
      .prepare(`SELECT ${PUBLIC_COLS} FROM users WHERE LOWER(email) = LOWER(?)`)
      .get(email);
    return row as PublicUserRecord | undefined;
  }

  findByMemberCode(memberCode: string): PublicUserRecord | undefined {
    const row = this.db
      .prepare(`SELECT ${PUBLIC_COLS} FROM users WHERE LOWER(member_code) = LOWER(?)`)
      .get(memberCode);
    return row as PublicUserRecord | undefined;
  }

  findById(id: number): PublicUserRecord | undefined {
    const row = this.db
      .prepare(`SELECT ${PUBLIC_COLS} FROM users WHERE id = ?`)
      .get(id);
    return row as PublicUserRecord | undefined;
  }

  findAll(role?: UserRole): PublicUserRecord[] {
    if (role) {
      return this.db
        .prepare(`SELECT ${PUBLIC_COLS} FROM users WHERE role = ? ORDER BY id ASC`)
        .all(role) as unknown as PublicUserRecord[];
    }
    return this.db
      .prepare(`SELECT ${PUBLIC_COLS} FROM users ORDER BY id ASC`)
      .all() as unknown as PublicUserRecord[];
  }

  getMaxReaderSequence(): number {
    const rows = this.db
      .prepare("SELECT member_code FROM users WHERE member_code LIKE 'BD-%'")
      .all() as Array<{ member_code: string }>;
    let max = 0;
    for (const row of rows) {
      const m = /^BD-(\d+)$/.exec(row.member_code);
      if (m) {
        const n = Number(m[1]);
        if (n > max) max = n;
      }
    }
    return max;
  }

  create(input: Omit<UserRecord, 'id' | 'created_at'>): PublicUserRecord {
    const res = this.db
      .prepare(
        `INSERT INTO users (username, member_code, full_name, email, password_hash, role, phone, status, card_expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.username,
        input.member_code,
        input.full_name,
        input.email,
        input.password_hash,
        input.role,
        input.phone,
        input.status,
        input.card_expires_at ?? '2027-12-31'
      );
    return this.findById(Number(res.lastInsertRowid))!;
  }

  updateUser(
    id: number,
    input: Partial<{ full_name: string; phone: string; role: UserRole }>
  ): PublicUserRecord | undefined {
    const existing = this.findById(id);
    if (!existing) return undefined;
    this.db
      .prepare('UPDATE users SET full_name = ?, phone = ?, role = ? WHERE id = ?')
      .run(
        input.full_name ?? existing.full_name,
        input.phone ?? existing.phone,
        input.role ?? existing.role,
        id
      );
    return this.findById(id);
  }

  updateOwnProfile(
    id: number,
    input: { full_name: string; phone: string }
  ): PublicUserRecord | undefined {
    this.db
      .prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?')
      .run(input.full_name, input.phone, id);
    return this.findById(id);
  }

  renewCard(id: number, newExpiresAt: string): PublicUserRecord | undefined {
    this.db.prepare('UPDATE users SET card_expires_at = ? WHERE id = ?').run(newExpiresAt, id);
    return this.findById(id);
  }

  updatePassword(id: number, passwordHash: string): void {
    // Tăng token_version để mọi phiên đăng nhập (JWT) cũ hết hiệu lực ngay
    this.db
      .prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?')
      .run(passwordHash, id);
  }

  updateStatus(id: number, status: UserStatus): PublicUserRecord | undefined {
    this.db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
    return this.findById(id);
  }

  countActiveByRole(role: UserRole): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = ? AND status = 'ACTIVE'")
      .get(role) as { cnt: number };
    return Number(row.cnt);
  }
}
