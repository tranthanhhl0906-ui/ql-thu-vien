import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import { addDaysIso, canReserveBook } from '../domain/loanPolicy.js';
import {
  IAuditLogRepository,
  IBookRepository,
  ILoanRepository,
  IReservationRepository,
  IUnitOfWork,
  ReservationRecord,
  UserRole,
} from '../repositories/interfaces.js';

export class ReservationService {
  constructor(
    private readonly bookRepo: IBookRepository,
    private readonly loanRepo: ILoanRepository,
    private readonly reservationRepo: IReservationRepository,
    private readonly auditRepo: IAuditLogRepository,
    private readonly uow: IUnitOfWork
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
        expires_at: addDaysIso(today, 7),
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
    actorRole: UserRole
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

      // Nếu bản sao đang được giữ chỗ riêng cho phiếu READY này thì trả về AVAILABLE
      if (res.status === 'READY') {
        const copies = this.bookRepo.listCopiesByBookId(res.book_id);
        const reservedCopy = copies.find((c) => c.status === 'RESERVED');
        if (reservedCopy) {
          this.bookRepo.updateCopyStatus(reservedCopy.id, 'AVAILABLE');
        }
      }

      const updated = this.reservationRepo.updateStatus(reservationId, 'CANCELLED')!;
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
}
