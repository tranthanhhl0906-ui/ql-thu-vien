import { AppError } from '../domain/errors.js';
import { FINE_POLICY } from '../domain/fineCalculator.js';
import { LOAN_POLICY } from '../domain/loanPolicy.js';
import {
  IAuditLogRepository,
  IBookRepository,
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
  ISettingsRepository,
  IUnitOfWork,
  IUserRepository,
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
    private readonly backupDeps?: {
      userRepo: IUserRepository;
      bookRepo: IBookRepository;
      loanRepo: ILoanRepository;
      reservationRepo: IReservationRepository;
      fineRepo: IFineRepository;
    }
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
    if (!this.backupDeps) {
      throw new AppError('Chức năng sao lưu chưa được cấu hình đầy đủ.', 500);
    }

    const { userRepo, bookRepo, loanRepo, reservationRepo, fineRepo } = this.backupDeps;
    const books = bookRepo.searchBooks();
    const copiesByBook = books.map((b) => ({
      book_id: b.id,
      copies: bookRepo.listCopiesByBookId(b.id),
    }));

    const payload = {
      exported_at: new Date().toISOString(),
      service: 'QLThuVien',
      settings: this.getPolicySettings(),
      categories: bookRepo.listCategories(),
      books,
      book_copies: copiesByBook.flatMap((x) => x.copies),
      users: userRepo.findAll(),
      loans: loanRepo.listLoans(),
      reservations: reservationRepo.listReservations(),
      fines: fineRepo.listFines(),
      audit_logs: this.auditRepo.listRecent(100),
    };

    this.auditRepo.create({
      actor_id: actorId,
      action: 'BACKUP_SYSTEM',
      entity_type: 'system',
      entity_id: 0,
      detail: `Sao lưu toàn bộ dữ liệu (${payload.users.length} tài khoản, ${payload.books.length} đầu sách, ${payload.loans.length} phiếu mượn)`,
    });

    return payload;
  }
}
