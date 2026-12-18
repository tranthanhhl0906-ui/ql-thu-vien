import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import {
  FineRecord,
  FineStatus,
  IAuditLogRepository,
  IFineRepository,
  IUnitOfWork,
  UserRole,
} from '../repositories/interfaces.js';

export class FineService {
  constructor(
    private readonly fineRepo: IFineRepository,
    private readonly auditRepo: IAuditLogRepository,
    private readonly uow?: IUnitOfWork
  ) {}

  listFines(actorId: number, actorRole: UserRole, status?: FineStatus): FineRecord[] {
    if (actorRole === 'READER') {
      return this.fineRepo.listFines({ readerId: actorId, status });
    }
    return this.fineRepo.listFines({ status });
  }

  payOrWaiveFine(
    fineId: number,
    actorId: number,
    targetStatus: 'PAID' | 'WAIVED' = 'PAID',
    today: string = getTodayIso()
  ): FineRecord {
    // Cập nhật phí phạt và ghi nhật ký là một đơn vị nguyên tử
    return this.uow
      ? this.uow.runInTransaction(() => this.applyFineDecision(fineId, actorId, targetStatus, today))
      : this.applyFineDecision(fineId, actorId, targetStatus, today);
  }

  private applyFineDecision(
    fineId: number,
    actorId: number,
    targetStatus: 'PAID' | 'WAIVED',
    today: string
  ): FineRecord {
    const fine = this.fineRepo.findById(fineId);
    if (!fine) {
      throw new AppError('Không tìm thấy khoản phí phạt.', 404);
    }
    if (fine.status !== 'UNPAID') {
      throw new AppError('Khoản phí phạt này đã được xử lý trước đó.', 400);
    }

    const updated = this.fineRepo.updateStatus(fineId, targetStatus, today)!;
    this.auditRepo.create({
      actor_id: actorId,
      action: targetStatus === 'PAID' ? 'COLLECT_FINE' : 'WAIVE_FINE',
      entity_type: 'fine',
      entity_id: fineId,
      detail: `${targetStatus === 'PAID' ? 'Thu' : 'Miễn'} phí phạt ${fine.amount.toLocaleString('vi-VN')}đ`,
    });
    return updated;
  }
}
