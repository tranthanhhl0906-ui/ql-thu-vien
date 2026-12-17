import { formatLoanCode } from '../domain/codeFormat.js';
import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import { calculateLateFine, FINE_POLICY } from '../domain/fineCalculator.js';
import {
  canBorrowBook,
  canRenewLoan,
  computeInitialDueDate,
  computeNewDueDate,
} from '../domain/loanPolicy.js';
import {
  CopyCondition,
  FineRecord,
  IAuditLogRepository,
  IBookRepository,
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
  IUnitOfWork,
  IUserRepository,
  LoanRecord,
  LoanStatus,
  UserRole,
} from '../repositories/interfaces.js';
import { releaseOrPromoteCopy } from './reservationQueue.js';

export interface ReturnPreviewResult {
  loan: LoanRecord;
  returnDate: string;
  effectiveDueDate: string;
  daysLate: number;
  lateFineAmount: number;
  breakdown: string;
  hasPendingReservation: boolean;
}

export class LoanService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly bookRepo: IBookRepository,
    private readonly loanRepo: ILoanRepository,
    private readonly reservationRepo: IReservationRepository,
    private readonly fineRepo: IFineRepository,
    private readonly auditRepo: IAuditLogRepository,
    private readonly uow: IUnitOfWork
  ) {}

  listLoans(actorId: number, actorRole: UserRole, status?: LoanStatus): LoanRecord[] {
    if (actorRole === 'READER') {
      return this.loanRepo.listLoans({ readerId: actorId, status });
    }
    return this.loanRepo.listLoans({ status });
  }

  issueLoan(
    librarianId: number,
    readerId: number,
    copyId: number,
    borrowDate: string = getTodayIso(),
    note = ''
  ): LoanRecord {
    return this.uow.runInTransaction(() => {
      const reader = this.userRepo.findById(readerId);
      if (!reader) {
        throw new AppError('Không tìm thấy tài khoản bạn đọc.', 404);
      }
      if (reader.role !== 'READER') {
        throw new AppError('Chỉ lập phiếu mượn cho tài khoản có vai trò Bạn đọc.', 400);
      }

      const copy = this.bookRepo.findCopyById(copyId);
      if (!copy) {
        throw new AppError('Không tìm thấy bản sao sách.', 404);
      }

      const readyReservation = this.reservationRepo.findReadyByReaderAndBook(readerId, copy.book_id);
      const activeLoansCount = this.loanRepo.countActiveByReader(readerId);
      const unpaidFinesCount = this.fineRepo.countUnpaidByReader(readerId);
      const overdueLoansCount = this.loanRepo.countOverdueByReader(readerId, borrowDate);

      const reservedForReader = Boolean(
        readyReservation && (readyReservation.held_copy_id == null || readyReservation.held_copy_id === copyId)
      );

      const decision = canBorrowBook({
        readerStatus: reader.status,
        activeLoansCount,
        unpaidFinesCount,
        overdueLoansCount,
        copyStatus: copy.status,
        reservedForReader,
      });

      if (!decision.allowed) {
        throw new AppError(decision.reason ?? 'Không đủ điều kiện mượn sách.', 400);
      }

      const dueDate = computeInitialDueDate(borrowDate);
      const year = borrowDate.slice(0, 4);
      const loanCode = formatLoanCode(year, this.loanRepo.getMaxLoanSequence(year) + 1);
      const loan = this.loanRepo.create({
        loan_code: loanCode,
        reader_id: readerId,
        copy_id: copyId,
        librarian_id: librarianId,
        borrowed_at: borrowDate,
        due_date: dueDate,
        note,
      });

      this.bookRepo.updateCopyStatus(copyId, 'BORROWED');

      if (readyReservation) {
        this.reservationRepo.updateStatus(readyReservation.id, 'FULFILLED');
        if (readyReservation.held_copy_id != null && readyReservation.held_copy_id !== copyId) {
          releaseOrPromoteCopy(
            { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
            readyReservation.held_copy_id,
            copy.book_id,
            borrowDate
          );
        }
      }

      this.auditRepo.create({
        actor_id: librarianId,
        action: 'ISSUE_LOAN',
        entity_type: 'loan',
        entity_id: loan.id,
        detail: `Cấp phiếu ${loan.loan_code} (${copy.barcode}) cho ${reader.full_name}`,
      });

      return loan;
    });
  }

  renewLoan(
    loanId: number,
    actorId: number,
    actorRole: UserRole,
    today: string = getTodayIso()
  ): LoanRecord {
    return this.uow.runInTransaction(() => {
      const loan = this.loanRepo.findById(loanId);
      if (!loan) {
        throw new AppError('Không tìm thấy phiếu mượn.', 404);
      }
      if (actorRole === 'READER' && loan.reader_id !== actorId) {
        throw new AppError('Bạn không có quyền gia hạn phiếu mượn của người khác.', 403);
      }

      const bookId = loan.book_id ?? this.bookRepo.findCopyById(loan.copy_id)?.book_id;
      const hasPendingReservation = bookId
        ? this.reservationRepo.hasActiveReservationForBook(bookId)
        : false;

      const decision = canRenewLoan({
        loanStatus: loan.status,
        renewCount: loan.renew_count,
        dueDate: loan.due_date,
        today,
        hasPendingReservation,
      });

      if (!decision.allowed) {
        throw new AppError(decision.reason ?? 'Không thể gia hạn phiếu mượn.', 400);
      }

      const newDueDate = computeNewDueDate(loan.due_date);
      const updated = this.loanRepo.updateRenewal(loan.id, newDueDate, loan.renew_count + 1)!;

      this.auditRepo.create({
        actor_id: actorId,
        action: 'RENEW_LOAN',
        entity_type: 'loan',
        entity_id: loan.id,
        detail: `Gia hạn lần ${updated.renew_count} phiếu ${loan.loan_code}, hạn mới ${newDueDate}`,
      });

      return updated;
    });
  }

  previewReturn(loanId: number, returnDate: string = getTodayIso()): ReturnPreviewResult {
    const loan = this.loanRepo.findById(loanId);
    if (!loan) {
      throw new AppError('Không tìm thấy phiếu mượn.', 404);
    }
    if (loan.status === 'RETURNED') {
      throw new AppError('Phiếu mượn này đã được trả trước đó.', 400);
    }

    const calc = calculateLateFine(loan.due_date, returnDate);
    const bookId = loan.book_id ?? this.bookRepo.findCopyById(loan.copy_id)?.book_id;
    const hasPendingReservation = bookId
      ? Boolean(this.reservationRepo.findOldestPendingByBook(bookId))
      : false;

    return {
      loan,
      returnDate,
      effectiveDueDate: calc.effectiveDueDate,
      daysLate: calc.daysLate,
      lateFineAmount: calc.amount,
      breakdown: calc.breakdown,
      hasPendingReservation,
    };
  }

  returnLoan(
    loanId: number,
    librarianId: number,
    returnDate: string = getTodayIso(),
    condition: CopyCondition = 'GOOD'
  ): {
    loan: LoanRecord;
    fine: FineRecord | null;
    fulfilledReservationId: number | null;
  } {
    return this.uow.runInTransaction(() => {
      const preview = this.previewReturn(loanId, returnDate);
      const loan = this.loanRepo.markReturned(loanId, returnDate)!;

      let fine: FineRecord | null = null;
      const isLost = condition === 'LOST';
      const totalAmount = preview.lateFineAmount + (isLost ? FINE_POLICY.LOST_BOOK_DEFAULT_FINE : 0);

      if (totalAmount > 0) {
        const reasons: string[] = [];
        if (preview.lateFineAmount > 0) {
          reasons.push(`Quá hạn ${preview.daysLate} ngày (${preview.breakdown})`);
        }
        if (isLost) {
          reasons.push(`Bồi thường mất sách (${FINE_POLICY.LOST_BOOK_DEFAULT_FINE.toLocaleString('vi-VN')}đ)`);
        }

        fine = this.fineRepo.create({
          loan_id: loan.id,
          reader_id: loan.reader_id,
          days_late: preview.daysLate,
          amount: totalAmount,
          reason: reasons.join('; '),
        });
      }

      let fulfilledReservationId: number | null = null;
      if (isLost) {
        this.bookRepo.updateCopyStatus(loan.copy_id, 'LOST', 'LOST');
      } else {
        const copy = this.bookRepo.findCopyById(loan.copy_id)!;
        fulfilledReservationId = releaseOrPromoteCopy(
          { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
          loan.copy_id,
          copy.book_id,
          returnDate,
          condition
        );
      }

      this.auditRepo.create({
        actor_id: librarianId,
        action: 'RETURN_LOAN',
        entity_type: 'loan',
        entity_id: loan.id,
        detail: `Trả sách phiếu ${loan.loan_code}${fine ? ` - Phạt ${fine.amount.toLocaleString('vi-VN')}đ` : ''}`,
      });

      return { loan, fine, fulfilledReservationId };
    });
  }
}
