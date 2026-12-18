import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { AppError } from '../domain/errors.js';
import { FINE_POLICY } from '../domain/fineCalculator.js';
import { LOAN_POLICY } from '../domain/loanPolicy.js';
import {
  BACKUP_TABLES,
  BackupTableName,
  BackupTables,
  IAuditLogRepository,
  IBackupRepository,
  ISettingsRepository,
  IUnitOfWork,
  SystemPolicySettings,
  UserRole,
} from '../repositories/interfaces.js';

export const DEFAULT_SYSTEM_SETTINGS: SystemPolicySettings = {
  max_active_loans: LOAN_POLICY.MAX_ACTIVE_LOANS,
  default_loan_days: LOAN_POLICY.DEFAULT_LOAN_DAYS,
  renew_extra_days: LOAN_POLICY.RENEW_EXTRA_DAYS,
  max_renew_count: LOAN_POLICY.MAX_RENEW_COUNT,
  reservation_hold_days: LOAN_POLICY.RESERVATION_HOLD_DAYS,
  fine_tier1_rate: FINE_POLICY.TIER1_RATE,
  fine_tier2_rate: FINE_POLICY.TIER2_RATE,
  fine_tier3_rate: FINE_POLICY.TIER3_RATE,
  max_fine_cap: FINE_POLICY.MAX_FINE,
  lost_compensation_pct: 100,
};

function parsePositiveInt(raw: string | undefined, fallback: number, min = 0): number {
  if (raw === undefined) return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < min) {
    return fallback;
  }
  return num;
}

export class SettingsService {
  constructor(
    private readonly settingsRepo: ISettingsRepository,
    private readonly auditRepo: IAuditLogRepository,
    private readonly uow: IUnitOfWork,
    private readonly backupRepo?: IBackupRepository
  ) {}

  getPolicySettings(): SystemPolicySettings {
    const raw = this.settingsRepo.getAll();
    return {
      max_active_loans: parsePositiveInt(raw.max_active_loans, DEFAULT_SYSTEM_SETTINGS.max_active_loans, 1),
      default_loan_days: parsePositiveInt(raw.default_loan_days, DEFAULT_SYSTEM_SETTINGS.default_loan_days, 1),
      renew_extra_days: parsePositiveInt(raw.renew_extra_days, DEFAULT_SYSTEM_SETTINGS.renew_extra_days, 1),
      max_renew_count: parsePositiveInt(raw.max_renew_count, DEFAULT_SYSTEM_SETTINGS.max_renew_count, 0),
      reservation_hold_days: parsePositiveInt(raw.reservation_hold_days, DEFAULT_SYSTEM_SETTINGS.reservation_hold_days, 1),
      fine_tier1_rate: parsePositiveInt(raw.fine_tier1_rate, DEFAULT_SYSTEM_SETTINGS.fine_tier1_rate, 0),
      fine_tier2_rate: parsePositiveInt(raw.fine_tier2_rate, DEFAULT_SYSTEM_SETTINGS.fine_tier2_rate, 0),
      fine_tier3_rate: parsePositiveInt(raw.fine_tier3_rate, DEFAULT_SYSTEM_SETTINGS.fine_tier3_rate, 0),
      max_fine_cap: parsePositiveInt(raw.max_fine_cap, DEFAULT_SYSTEM_SETTINGS.max_fine_cap, 0),
      lost_compensation_pct: Math.min(
        200,
        parsePositiveInt(raw.lost_compensation_pct, DEFAULT_SYSTEM_SETTINGS.lost_compensation_pct, 0)
      ),
    };
  }

  updatePolicySettings(
    actorId: number,
    actorRole: UserRole,
    input: Partial<SystemPolicySettings>
  ): SystemPolicySettings {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên mới được thiết lập quy định hệ thống.', 403);
    }

    return this.uow.runInTransaction(() => {
      const current = this.getPolicySettings();
      const merged: SystemPolicySettings = {
        max_active_loans: input.max_active_loans ?? current.max_active_loans,
        default_loan_days: input.default_loan_days ?? current.default_loan_days,
        renew_extra_days: input.renew_extra_days ?? current.renew_extra_days,
        max_renew_count: input.max_renew_count ?? current.max_renew_count,
        reservation_hold_days: input.reservation_hold_days ?? current.reservation_hold_days,
        fine_tier1_rate: input.fine_tier1_rate ?? current.fine_tier1_rate,
        fine_tier2_rate: input.fine_tier2_rate ?? current.fine_tier2_rate,
        fine_tier3_rate: input.fine_tier3_rate ?? current.fine_tier3_rate,
        max_fine_cap: input.max_fine_cap ?? current.max_fine_cap,
        lost_compensation_pct: input.lost_compensation_pct ?? current.lost_compensation_pct,
      };

      const entries: Record<string, string> = {};
      for (const [key, val] of Object.entries(merged)) {
        entries[key] = String(val);
      }
      this.settingsRepo.setMany(entries);

      this.auditRepo.create({
        actor_id: actorId,
        action: 'UPDATE_SETTINGS',
        entity_type: 'system_settings',
        entity_id: 0,
        detail: `Cập nhật quy định: tối đa ${merged.max_active_loans} cuốn, ${merged.default_loan_days} ngày/lượt, phạt ${merged.fine_tier1_rate}đ/${merged.fine_tier2_rate}đ/${merged.fine_tier3_rate}đ`,
      });

      return merged;
    });
  }

  exportBackup(actorId: number, actorRole: UserRole) {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên mới được phép sao lưu dữ liệu hệ thống.', 403);
    }
    if (!this.backupRepo) {
      throw new AppError('Chức năng sao lưu chưa được cấu hình đầy đủ.', 500);
    }

    const tables = this.backupRepo.exportTables();
    const payload = {
      format_version: BACKUP_FORMAT_VERSION,
      exported_at: new Date().toISOString(),
      service: 'QLThuVien',
      settings: this.getPolicySettings(),
      ...tables,
    };

    this.auditRepo.create({
      actor_id: actorId,
      action: 'BACKUP_SYSTEM',
      entity_type: 'system',
      entity_id: 0,
      detail: `Sao lưu toàn bộ dữ liệu (${tables.users.length} tài khoản, ${tables.books.length} đầu sách, ${tables.loans.length} phiếu mượn)`,
    });

    return payload;
  }

  /**
   * Khôi phục toàn bộ dữ liệu từ file sao lưu JSON (format_version 2) trong MỘT giao dịch.
   * - Tài khoản còn tồn tại giữ nguyên mật khẩu hiện tại (file sao lưu không chứa mật khẩu).
   * - Tài khoản chỉ có trong file sao lưu nhận mật khẩu ngẫu nhiên: Quản trị viên cần đặt lại.
   * - Mọi phiên đăng nhập bị thu hồi sau khi khôi phục.
   */
  restoreBackup(
    actorId: number,
    actorRole: UserRole,
    raw: unknown
  ): { restored: Record<BackupTableName, number>; usersNeedingPasswordReset: string[] } {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên mới được phép khôi phục dữ liệu hệ thống.', 403);
    }
    if (!this.backupRepo) {
      throw new AppError('Chức năng khôi phục chưa được cấu hình đầy đủ.', 500);
    }
    const backupRepo = this.backupRepo;
    const tables = parseBackupPayload(raw);

    return this.uow.runInTransaction(() => {
      const current = new Map(backupRepo.listPasswordState().map((u) => [u.id, u]));
      const unusableHash = bcrypt.hashSync(randomUUID(), 10);
      const usersNeedingPasswordReset: string[] = [];

      backupRepo.replaceAll(tables, (userId) => {
        const existing = current.get(userId);
        if (existing) {
          return { password_hash: existing.password_hash, token_version: existing.token_version + 1 };
        }
        const row = tables.users.find((u) => Number(u.id) === userId);
        usersNeedingPasswordReset.push(String(row?.member_code ?? userId));
        return { password_hash: unusableHash, token_version: 1 };
      });

      const activeAdmins = tables.users.filter((u) => u.role === 'ADMIN' && u.status === 'ACTIVE');
      if (
        activeAdmins.length === 0 ||
        !activeAdmins.some((u) => current.has(Number(u.id)))
      ) {
        throw new AppError(
          'File sao lưu không có Quản trị viên đang hoạt động nào đăng nhập được sau khi khôi phục — đã hủy thao tác.',
          400
        );
      }

      const auditActor = tables.users.some((u) => Number(u.id) === actorId)
        ? actorId
        : Number(activeAdmins[0].id);
      this.auditRepo.create({
        actor_id: auditActor,
        action: 'RESTORE_SYSTEM',
        entity_type: 'system',
        entity_id: 0,
        detail: `Khôi phục dữ liệu từ bản sao lưu (${tables.users.length} tài khoản, ${tables.books.length} đầu sách, ${tables.loans.length} phiếu mượn)`,
      });

      const restored = Object.fromEntries(
        BACKUP_TABLES.map((t) => [t, tables[t].length])
      ) as Record<BackupTableName, number>;
      return { restored, usersNeedingPasswordReset };
    });
  }
}

export const BACKUP_FORMAT_VERSION = 2;

function parseBackupPayload(raw: unknown): BackupTables {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError('File sao lưu không hợp lệ.', 400);
  }
  const obj = raw as Record<string, unknown>;
  if (obj.service !== 'QLThuVien') {
    throw new AppError('File sao lưu không phải của hệ thống QLThuVien.', 400);
  }
  if (obj.format_version !== BACKUP_FORMAT_VERSION) {
    throw new AppError(
      `Định dạng sao lưu không được hỗ trợ (cần format_version = ${BACKUP_FORMAT_VERSION}). Vui lòng dùng bản sao lưu xuất từ phiên bản hiện tại.`,
      400
    );
  }
  const tables = {} as BackupTables;
  for (const table of BACKUP_TABLES) {
    const rows = obj[table];
    if (!Array.isArray(rows)) {
      throw new AppError(`File sao lưu thiếu bảng "${table}".`, 400);
    }
    tables[table] = rows.map((row, idx) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new AppError(`Dòng ${idx + 1} của bảng "${table}" không hợp lệ.`, 400);
      }
      const clean: Record<string, string | number | null> = {};
      for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
        if (!/^[a-z_]+$/.test(key)) {
          throw new AppError(`Tên cột "${key}" trong bảng "${table}" không hợp lệ.`, 400);
        }
        if (value !== null && typeof value !== 'string' && typeof value !== 'number') {
          throw new AppError(`Giá trị cột "${key}" trong bảng "${table}" không hợp lệ.`, 400);
        }
        clean[key] = value as string | number | null;
      }
      return clean;
    });
  }
  if (tables.users.length === 0) {
    throw new AppError('File sao lưu không có tài khoản nào.', 400);
  }
  return tables;
}
