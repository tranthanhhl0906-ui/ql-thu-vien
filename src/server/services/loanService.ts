import { formatLoanCode } from '../domain/codeFormat.js';
import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import { calculateLateFine, FINE_POLICY } from '../domain/fineCalculator.js';
import {
  addDaysIso,
  canBorrowBook,
  canRenewLoan,
  computeInitialDueDate,
  computeNewDueDate,
  LOAN_POLICY,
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
  SystemPolicySettings,
  UserRole,
} from '../repositories/interfaces.js';
import { releaseOrPromoteCopy } from './reservationQueue.js';
import { SettingsService } from './settingsService.js';

export interface ReturnPreviewResult {
  loan: LoanRecord;
  returnDate: string;
  effectiveDueDate: string;
  daysLate: number;
  lateFineAmount: number;
  breakdown: string;
  hasPendingReservation: boolean;
  coverPrice: number;
  lostCompensationAmount: number;
}

export class LoanService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly bookRepo: IBookRepository,
    private readonly loanRepo: ILoanRepository,
    private readonly reservationRepo: IReservationRepository,
    private readonly fineRepo: IFineRepository,
    private readonly auditRepo: IAuditLogRepository,
    private readonly uow: IUnitOfWork,
    private readonly settingsService?: SettingsService
  ) {}

  private getPolicy(): SystemPolicySettings | undefined {
    return this.settingsService?.getPolicySettings();
  }

  /** Ngày nghiệp vụ không được vượt quá ngày hiện tại của máy chủ. */
  private assertNotFuture(date: string, label: string): void {
    if (date > getTodayIso()) {
      throw new AppError(`${label} không được sau ngày hiện tại (${getTodayIso()}).`, 400);
    }
  }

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
    this.assertNotFuture(borrowDate, 'Ngày mượn');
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
      // Dùng ngày muộn hơn giữa ngày mượn và hôm nay: lùi ngày mượn không che được sách đang quá hạn
      const today = getTodayIso();
      const overdueLoansCount = this.loanRepo.countOverdueByReader(
        readerId,
        borrowDate > today ? borrowDate : today
      );

      const reservedForReader = Boolean(
        readyReservation && (readyReservation.held_copy_id == null || readyReservation.held_copy_id === copyId)
      );

      const policy = this.getPolicy();
      const decision = canBorrowBook({
        readerStatus: reader.status,
        activeLoansCount,
        unpaidFinesCount,
        overdueLoansCount,
        copyStatus: copy.status,
        copyCondition: copy.condition,
        reservedForReader,
        cardExpiresAt: reader.card_expires_at,
        today: borrowDate,
        maxActiveLoans: policy?.max_active_loans,
      });

      if (!decision.allowed) {
        throw new AppError(decision.reason ?? 'Không đủ điều kiện mượn sách.', 400);
      }

      const dueDate = computeInitialDueDate(borrowDate, policy?.default_loan_days);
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
            borrowDate,
            undefined,
            policy?.reservation_hold_days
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

  requestLoan(
    readerId: number,
    bookId: number,
    requestDate: string = getTodayIso(),
    note = ''
  ): LoanRecord {
    return this.uow.runInTransaction(() => {
      const reader = this.userRepo.findById(readerId);
      if (!reader) {
        throw new AppError('Không tìm thấy tài khoản bạn đọc.', 404);
      }
      if (reader.role !== 'READER') {
        throw new AppError('Chỉ tài khoản Bạn đọc mới gửi yêu cầu mượn sách trực tuyến.', 400);
      }
      const book = this.bookRepo.findBookById(bookId);
      if (!book) {
        throw new AppError('Không tìm thấy đầu sách.', 404);
      }
      if (this.loanRepo.hasActiveLoanForBook(readerId, bookId)) {
        throw new AppError('Bạn đã có phiếu mượn hoặc yêu cầu đang xử lý cho đầu sách này.', 400);
      }

      const copies = this.bookRepo.listCopiesByBookId(bookId);
      const readyReservation = this.reservationRepo.findReadyByReaderAndBook(readerId, bookId);
      const selectedCopy =
        (readyReservation?.held_copy_id
          ? copies.find((c) => c.id === readyReservation.held_copy_id && c.status === 'RESERVED')
          : undefined) ?? copies.find((c) => c.status === 'AVAILABLE' && c.condition !== 'DAMAGED');

      if (!selectedCopy) {
        throw new AppError('Đầu sách hiện đã hết bản sao khả dụng trên kệ, vui lòng chọn Đặt trước.', 400);
      }

      const policy = this.getPolicy();
      const decision = canBorrowBook({
        readerStatus: reader.status,
        activeLoansCount: this.loanRepo.countActiveByReader(readerId),
        unpaidFinesCount: this.fineRepo.countUnpaidByReader(readerId),
        overdueLoansCount: this.loanRepo.countOverdueByReader(readerId, requestDate),
        copyStatus: selectedCopy.status,
        copyCondition: selectedCopy.condition,
        reservedForReader: Boolean(readyReservation),
        cardExpiresAt: reader.card_expires_at,
        today: requestDate,
        maxActiveLoans: policy?.max_active_loans,
      });
      if (!decision.allowed) {
        throw new AppError(decision.reason ?? 'Không đủ điều kiện gửi yêu cầu mượn sách.', 400);
      }

      const dueDate = computeInitialDueDate(requestDate, policy?.default_loan_days);
      const year = requestDate.slice(0, 4);
      const loanCode = formatLoanCode(year, this.loanRepo.getMaxLoanSequence(year) + 1);
      const loan = this.loanRepo.createRequest
        ? this.loanRepo.createRequest({
            loan_code: loanCode,
            reader_id: readerId,
            copy_id: selectedCopy.id,
            borrowed_at: requestDate,
            due_date: dueDate,
            note: note || 'Yêu cầu mượn online chờ thủ thư duyệt',
          })
        : this.loanRepo.create({
            loan_code: loanCode,
            reader_id: readerId,
            copy_id: selectedCopy.id,
            librarian_id: readerId,
            borrowed_at: requestDate,
            due_date: dueDate,
            note,
          });

      this.bookRepo.updateCopyStatus(selectedCopy.id, 'BORROWED');
      if (readyReservation) {
        this.reservationRepo.updateStatus(readyReservation.id, 'FULFILLED');
      }

      this.auditRepo.create({
        actor_id: readerId,
        action: 'REQUEST_LOAN',
        entity_type: 'loan',
        entity_id: loan.id,
        detail: `${reader.full_name} gửi yêu cầu mượn online ${loan.loan_code} (${book.title})`,
      });

      return loan;
    });
  }

  approveLoanRequest(
    loanId: number,
    librarianId: number,
    approveDate: string = getTodayIso()
  ): LoanRecord {
    return this.uow.runInTransaction(() => {
      const loan = this.loanRepo.findById(loanId);
      if (!loan) {
        throw new AppError('Không tìm thấy phiếu yêu cầu mượn.', 404);
      }
      if (loan.status !== 'REQUESTED') {
        throw new AppError('Chỉ có thể duyệt các phiếu đang ở trạng thái chờ duyệt (REQUESTED).', 400);
      }
      const reader = this.userRepo.findById(loan.reader_id);
      if (!reader || reader.status !== 'ACTIVE') {
        throw new AppError('Tài khoản bạn đọc đang bị khóa hoặc không tồn tại.', 400);
      }
      // Kiểm tra lại điều kiện mượn tại thời điểm duyệt (có thể đã thay đổi kể từ lúc gửi yêu cầu)
      if (reader.card_expires_at && reader.card_expires_at < approveDate) {
        throw new AppError('Thẻ bạn đọc đã hết hạn sử dụng, cần gia hạn thẻ trước khi duyệt.', 400);
      }
      if (this.fineRepo.countUnpaidByReader(reader.id) > 0) {
        throw new AppError('Bạn đọc còn phí phạt chưa thanh toán, chưa thể duyệt yêu cầu mượn.', 400);
      }
      if (this.loanRepo.countOverdueByReader(reader.id, approveDate) > 0) {
        throw new AppError('Bạn đọc đang có sách quá hạn chưa trả, chưa thể duyệt yêu cầu mượn.', 400);
      }
      const policy = this.getPolicy();
      const dueDate = computeInitialDueDate(approveDate, policy?.default_loan_days);
      const updated = this.loanRepo.approveRequest
        ? this.loanRepo.approveRequest(loanId, librarianId, approveDate, dueDate)!
        : loan;

      this.auditRepo.create({
        actor_id: librarianId,
        action: 'APPROVE_LOAN',
        entity_type: 'loan',
        entity_id: loanId,
        detail: `Duyệt phiếu yêu cầu ${loan.loan_code} (hạn trả ${dueDate})`,
      });

      return updated;
    });
  }

  rejectLoanRequest(
    loanId: number,
    actorId: number,
    actorRole: UserRole,
    reason = '',
    today: string = getTodayIso()
  ): LoanRecord {
    return this.uow.runInTransaction(() => {
      const loan = this.loanRepo.findById(loanId);
      if (!loan) {
        throw new AppError('Không tìm thấy phiếu yêu cầu mượn.', 404);
      }
      if (loan.status !== 'REQUESTED') {
        throw new AppError('Chỉ có thể hủy/từ chối phiếu đang chờ duyệt.', 400);
      }
      if (actorRole === 'READER' && loan.reader_id !== actorId) {
        throw new AppError('Bạn không có quyền hủy yêu cầu mượn của bạn đọc khác.', 403);
      }

      const policy = this.getPolicy();
      const noteText =
        reason.trim() ||
        (actorRole === 'READER' ? 'Bạn đọc tự hủy yêu cầu mượn online' : 'Thủ thư từ chối yêu cầu');
      const updated = this.loanRepo.rejectRequest
        ? this.loanRepo.rejectRequest(
            loanId,
            actorRole === 'READER' ? null : actorId,
            today,
            noteText
          )!
        : loan;

      const copy = this.bookRepo.findCopyById(loan.copy_id);
      if (copy) {
        releaseOrPromoteCopy(
          { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
          copy.id,
          copy.book_id,
          today,
          undefined,
          policy?.reservation_hold_days
        );
      }

      this.auditRepo.create({
        actor_id: actorId,
        action: 'REJECT_LOAN',
        entity_type: 'loan',
        entity_id: loanId,
        detail: `${actorRole === 'READER' ? 'Hủy' : 'Từ chối'} phiếu yêu cầu ${loan.loan_code}`,
      });

      return updated;
    });
  }

  quickIssueByCodes(
    librarianId: number,
    readerIdentifier: string,
    barcode: string,
    borrowDate: string = getTodayIso(),
    note = ''
  ): LoanRecord {
    const cleanReader = readerIdentifier.trim();
    const cleanBarcode = barcode.trim();
    if (!cleanReader || !cleanBarcode) {
      throw new AppError('Vui lòng nhập đầy đủ mã thẻ bạn đọc và mã vạch bản sao sách.', 400);
    }

    const reader =
      this.userRepo.findByMemberCode(cleanReader) ??
      this.userRepo.findByUsername(cleanReader) ??
      this.userRepo.findByEmail(cleanReader);
    if (!reader) {
      throw new AppError(`Không tìm thấy bạn đọc với mã "${cleanReader}".`, 404);
    }

    const copy = this.bookRepo.findCopyByBarcode(cleanBarcode);
    if (!copy) {
      throw new AppError(`Không tìm thấy bản sao sách có mã vạch "${cleanBarcode}".`, 404);
    }

    return this.issueLoan(librarianId, reader.id, copy.id, borrowDate, note);
  }

  previewReturnByScan(code: string, returnDate: string = getTodayIso()): ReturnPreviewResult {
    const cleanCode = code.trim();
    if (!cleanCode) {
      throw new AppError('Vui lòng nhập mã vạch bản sao hoặc mã phiếu mượn.', 400);
    }
    const loan = this.loanRepo.findActiveByBarcodeOrCode?.(cleanCode);
    if (!loan) {
      throw new AppError(`Không tìm thấy phiếu đang mượn nào khớp mã "${cleanCode}".`, 404);
    }
    return this.previewReturn(loan.id, returnDate);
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

      const policy = this.getPolicy();
      const decision = canRenewLoan({
        loanStatus: loan.status,
        renewCount: loan.renew_count,
        dueDate: loan.due_date,
        today,
        hasPendingReservation,
        maxRenewCount: policy?.max_renew_count,
      });

      if (!decision.allowed) {
        throw new AppError(decision.reason ?? 'Không thể gia hạn phiếu mượn.', 400);
      }

      const newDueDate = computeNewDueDate(loan.due_date, policy?.renew_extra_days);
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
    if (loan.status !== 'ACTIVE') {
      throw new AppError('Chỉ có thể trả phiếu đang mượn (ACTIVE).', 400);
    }
    if (returnDate < loan.borrowed_at) {
      throw new AppError(`Ngày trả không được trước ngày mượn (${loan.borrowed_at}).`, 400);
    }
    this.assertNotFuture(returnDate, 'Ngày trả');

    const policy = this.getPolicy();
    const calc = calculateLateFine(
      loan.due_date,
      returnDate,
      [],
      policy
        ? {
            tier1Rate: policy.fine_tier1_rate,
            tier2Rate: policy.fine_tier2_rate,
            tier3Rate: policy.fine_tier3_rate,
            maxFine: policy.max_fine_cap,
          }
        : undefined
    );
    const copy = this.bookRepo.findCopyById(loan.copy_id);
    const bookId = loan.book_id ?? copy?.book_id;
    const coverPrice =
      loan.cover_price ??
      (bookId ? this.bookRepo.findBookById(bookId)?.cover_price : undefined) ??
      FINE_POLICY.LOST_BOOK_DEFAULT_FINE;
    const lostPct = policy?.lost_compensation_pct ?? 100;
    const lostCompensationAmount = Math.round((coverPrice * lostPct) / 100);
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
      coverPrice,
      lostCompensationAmount,
    };
  }

  returnLoan(
    loanId: number,
    librarianId: number,
    returnDate: string = getTodayIso(),
    condition: CopyCondition = 'GOOD',
    lost = false,
    damageCompensationPct = 0
  ): {
    loan: LoanRecord;
    fine: FineRecord | null;
    fulfilledReservationId: number | null;
  } {
    return this.uow.runInTransaction(() => {
      const preview = this.previewReturn(loanId, returnDate);
      const loan = this.loanRepo.markReturned(loanId, returnDate)!;
      const policy = this.getPolicy();
      const clampedDamagePct = !lost ? Math.max(0, Math.min(100, damageCompensationPct)) : 0;
      const damageAmount =
        clampedDamagePct > 0 ? Math.round((preview.coverPrice * clampedDamagePct) / 100) : 0;
      const lostAmount = lost ? preview.lostCompensationAmount : 0;

      let fine: FineRecord | null = null;
      const totalAmount = preview.lateFineAmount + lostAmount + damageAmount;

      if (totalAmount > 0) {
        const reasons: string[] = [];
        if (preview.lateFineAmount > 0) {
          reasons.push(`Quá hạn ${preview.daysLate} ngày (${preview.breakdown})`);
        }
        if (lost) {
          reasons.push(
            `Bồi thường mất sách (${policy?.lost_compensation_pct ?? 100}% giá bìa = ${lostAmount.toLocaleString('vi-VN')}đ)`
          );
        }
        if (damageAmount > 0) {
          reasons.push(
            `Bồi thường hư hỏng sách (${clampedDamagePct}% giá bìa = ${damageAmount.toLocaleString('vi-VN')}đ)`
          );
        }

        fine = this.fineRepo.create({
          loan_id: loan.id,
          days_late: preview.daysLate,
          amount: totalAmount,
          reason: reasons.join('; '),
        });
      }

      let fulfilledReservationId: number | null = null;
      if (lost) {
        this.bookRepo.updateCopyStatus(loan.copy_id, 'LOST');
      } else {
        const copy = this.bookRepo.findCopyById(loan.copy_id)!;
        fulfilledReservationId = releaseOrPromoteCopy(
          { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
          loan.copy_id,
          copy.book_id,
          returnDate,
          condition,
          policy?.reservation_hold_days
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

  /**
   * Tự động hủy các yêu cầu mượn online (REQUESTED) quá hạn chờ duyệt để giải phóng bản sao
   * cho bạn đọc kế tiếp. Chỉ mở giao dịch ghi khi thực sự có phiếu cần hủy.
   */
  expireStaleRequests(today: string = getTodayIso()): number {
    if (!this.loanRepo.findStaleRequests) return 0;
    const validDays = LOAN_POLICY.LOAN_REQUEST_VALID_DAYS;
    const cutoff = addDaysIso(today, -validDays);
    const stale = this.loanRepo.findStaleRequests(cutoff);
    if (stale.length === 0) return 0;

    return this.uow.runInTransaction(() => {
      const policy = this.getPolicy();
      for (const loan of stale) {
        this.loanRepo.rejectRequest?.(
          loan.id,
          null,
          today,
          `Tự động hủy: quá ${validDays} ngày chưa được thủ thư duyệt`
        );
        const copy = this.bookRepo.findCopyById(loan.copy_id);
        if (copy) {
          releaseOrPromoteCopy(
            { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
            copy.id,
            copy.book_id,
            today,
            undefined,
            policy?.reservation_hold_days
          );
        }
        this.auditRepo.create({
          actor_id: loan.reader_id,
          action: 'EXPIRE_LOAN_REQUEST',
          entity_type: 'loan',
          entity_id: loan.id,
          detail: `Tự động hủy yêu cầu mượn ${loan.loan_code} quá ${validDays} ngày chưa duyệt`,
        });
      }
      return stale.length;
    });
  }
}
