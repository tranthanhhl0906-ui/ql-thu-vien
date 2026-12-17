import { AppError } from '../domain/errors.js';
import {
  FineRecord,
  FineStatus,
  IAuditLogRepository,
  IFineRepository,
  UserRole,
} from '../repositories/interfaces.js';
import { getTodayIso } from '../repositories/sqlite/seed.js';

export class FineService {
  constructor(
    private readonly fineRepo: IFineRepository,
    private readonly auditRepo: IAuditLogRepository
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
