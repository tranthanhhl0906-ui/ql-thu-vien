import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import { addDaysIso, canReserveBook, LOAN_POLICY } from '../domain/loanPolicy.js';
import {
  IAuditLogRepository,
  IBookRepository,
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
  IUnitOfWork,
  IUserRepository,
  ReservationRecord,
  UserRole,
} from '../repositories/interfaces.js';
import { releaseOrPromoteCopy } from './reservationQueue.js';
import { SettingsService } from './settingsService.js';

export class ReservationService {
  constructor(
    private readonly bookRepo: IBookRepository,
    private readonly loanRepo: ILoanRepository,
    private readonly reservationRepo: IReservationRepository,
    private readonly auditRepo: IAuditLogRepository,
    private readonly uow: IUnitOfWork,
    private readonly userRepo?: IUserRepository,
    private readonly settingsService?: SettingsService,
    private readonly fineRepo?: IFineRepository
  ) {}

  listReservations(actorId: number, actorRole: UserRole): ReservationRecord[] {
    if (actorRole === 'READER') {
      return this.reservationRepo.listReservations({ readerId: actorId });
    }
    return this.reservationRepo.listReservations();
  }

  createReservation(
    readerId: number,
    bookId: number,
    today: string = getTodayIso()
  ): ReservationRecord {
    return this.uow.runInTransaction(() => {
      if (this.userRepo) {
        const reader = this.userRepo.findById(readerId);
        if (!reader) {
          throw new AppError('Không tìm thấy tài khoản bạn đọc.', 404);
        }
        if (reader.role !== 'READER') {
          throw new AppError('Chỉ tài khoản Bạn đọc mới được đặt trước sách.', 403);
        }
        if (reader.status !== 'ACTIVE') {
          throw new AppError('Tài khoản bạn đọc đang bị khóa.', 403);
        }
        if (reader.card_expires_at && reader.card_expires_at < today) {
          throw new AppError('Thẻ bạn đọc đã hết hạn sử dụng, vui lòng gia hạn thẻ.', 400);
        }
      }
      if (this.fineRepo && this.fineRepo.countUnpaidByReader(readerId) > 0) {
        throw new AppError('Bạn đọc còn phí phạt chưa thanh toán, chưa thể đặt trước sách.', 400);
      }

      const book = this.bookRepo.findBookById(bookId);
      if (!book) {
        throw new AppError('Không tìm thấy đầu sách cần đặt trước.', 404);
      }

      const decision = canReserveBook({
        availableCopiesCount: Number(book.available_copies ?? 0),
        activeReservationsCount: this.reservationRepo.countActiveByReader(readerId),
        alreadyBorrowedByReader: this.loanRepo.hasActiveLoanForBook(readerId, bookId),
        alreadyReservedByReader: this.reservationRepo.hasReaderActiveReservationForBook(readerId, bookId),
      });

      if (!decision.allowed) {
        throw new AppError(decision.reason ?? 'Không thể đặt trước đầu sách này.', 400);
      }

      const reservation = this.reservationRepo.create({
        reader_id: readerId,
        book_id: bookId,
        reserved_at: today,
        expires_at: addDaysIso(today, LOAN_POLICY.RESERVATION_REQUEST_VALID_DAYS),
      });

      this.auditRepo.create({
        actor_id: readerId,
        action: 'CREATE_RESERVATION',
        entity_type: 'reservation',
        entity_id: reservation.id,
        detail: `Đặt trước đầu sách "${book.title}"`,
      });

      return reservation;
    });
  }

  cancelReservation(
    reservationId: number,
    actorId: number,
    actorRole: UserRole,
    today: string = getTodayIso()
  ): ReservationRecord {
    return this.uow.runInTransaction(() => {
      const res = this.reservationRepo.findById(reservationId);
      if (!res) {
        throw new AppError('Không tìm thấy phiếu đặt trước.', 404);
      }
      if (actorRole === 'READER' && res.reader_id !== actorId) {
        throw new AppError('Bạn không có quyền hủy đặt trước của người khác.', 403);
      }
      if (res.status !== 'PENDING' && res.status !== 'READY') {
        throw new AppError('Chỉ có thể hủy phiếu đặt trước đang chờ hoặc sẵn sàng.', 400);
      }

      const updated = this.reservationRepo.updateStatus(reservationId, 'CANCELLED')!;

      if (res.status === 'READY') {
        const copyId =
          res.held_copy_id ??
          this.bookRepo.listCopiesByBookId(res.book_id).find((c) => c.status === 'RESERVED')?.id;
        if (copyId) {
          releaseOrPromoteCopy(
            { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
            copyId,
            res.book_id,
            today,
            undefined,
            this.settingsService?.getPolicySettings().reservation_hold_days
          );
        }
      }

      this.auditRepo.create({
        actor_id: actorId,
        action: 'CANCEL_RESERVATION',
        entity_type: 'reservation',
        entity_id: reservationId,
        detail: `Hủy đặt trước sách "${res.book_title ?? res.book_id}"`,
      });
      return updated;
    });
  }

  expireStaleReservations(today: string = getTodayIso()): number {
    // Chỉ đọc trước: không mở giao dịch ghi cho mỗi request khi không có phiếu nào hết hạn
    // (node:sqlite chạy đồng bộ nên danh sách đọc được không đổi trước khi giao dịch bắt đầu)
    const expiredList = this.reservationRepo.findExpired(today);
    if (expiredList.length === 0) {
      return 0;
    }
    return this.uow.runInTransaction(() => {

      // Bước 1: đánh dấu EXPIRED cho toàn bộ PENDING quá hạn trước để tránh tự động nhấc lên khi xử lý READY
      for (const item of expiredList) {
        if (item.status === 'PENDING') {
          this.reservationRepo.updateStatus(item.id, 'EXPIRED');
        }
      }

      // Bước 2: đánh dấu EXPIRED cho READY quá hạn và chuyển bản sao cho người kế tiếp (hoặc AVAILABLE)
      for (const item of expiredList) {
        if (item.status === 'READY') {
          this.reservationRepo.updateStatus(item.id, 'EXPIRED');
          const copyId =
            item.held_copy_id ??
            this.bookRepo.listCopiesByBookId(item.book_id).find((c) => c.status === 'RESERVED')?.id;
          if (copyId) {
            releaseOrPromoteCopy(
              { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
              copyId,
              item.book_id,
              today,
              undefined,
              this.settingsService?.getPolicySettings().reservation_hold_days
            );
          }
        }
      }

      const systemAdmin = this.userRepo?.findAll('ADMIN')[0];
      if (systemAdmin) {
        this.auditRepo.create({
          actor_id: systemAdmin.id,
          action: 'EXPIRE_RESERVATION',
          entity_type: 'reservation',
          entity_id: expiredList[0].id,
          detail: `Tự động hết hạn ${expiredList.length} phiếu đặt trước quá hạn (${today})`,
        });
      }

      return expiredList.length;
    });
  }
}
