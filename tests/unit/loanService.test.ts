import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/server/domain/errors.js';
import {
  IAuditLogRepository,
  IBookRepository,
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
  IUnitOfWork,
  IUserRepository,
} from '../../src/server/repositories/interfaces.js';
import { LoanService } from '../../src/server/services/loanService.js';

function createMockRepos() {
  const userRepo: IUserRepository = {
    findAuthByIdentifier: vi.fn(),
    findByUsername: vi.fn(),
    findByEmail: vi.fn(),
    findByMemberCode: vi.fn(),
    findById: vi.fn().mockReturnValue({
      id: 3,
      username: 'sv01',
      member_code: 'A45101',
      full_name: 'Lê Văn Hùng',
      email: 'sv01@thanglong.edu.vn',
      role: 'READER',
      phone: '0912345601',
      status: 'ACTIVE',
      created_at: '2026-01-01',
    }),
    findAll: vi.fn().mockReturnValue([]),
    getMaxReaderSequence: vi.fn().mockReturnValue(0),
    create: vi.fn(),
    updateUser: vi.fn(),
    updatePassword: vi.fn(),
    updateStatus: vi.fn(),
    countActiveByRole: vi.fn().mockReturnValue(2),
  };

  const bookRepo: IBookRepository = {
    listCategories: vi.fn().mockReturnValue([]),
    findCategoryByCode: vi.fn(),
    createCategory: vi.fn(),
    searchBooks: vi.fn().mockReturnValue([]),
    findBookById: vi.fn(),
    findBookByIsbn: vi.fn(),
    createBook: vi.fn(),
    updateBook: vi.fn(),
    hasLoansOrActiveReservations: vi.fn().mockReturnValue(false),
    deleteBook: vi.fn().mockReturnValue(true),
    listCopiesByBookId: vi.fn().mockReturnValue([]),
    findCopyById: vi.fn().mockReturnValue({
      id: 10,
      book_id: 2,
      barcode: 'TLU-BK-010',
      condition: 'GOOD',
      status: 'AVAILABLE',
      acquired_at: '2026-01-01',
      book_title: 'Clean Code',
    }),
    findCopyByBarcode: vi.fn(),
    createCopy: vi.fn(),
    getMaxBarcodeSequence: vi.fn().mockReturnValue(24),
    updateCopyStatus: vi.fn(),
  };

  const loanRepo: ILoanRepository = {
    listLoans: vi.fn().mockReturnValue([]),
    findById: vi.fn(),
    countActiveByReader: vi.fn().mockReturnValue(1),
    countOverdueByReader: vi.fn().mockReturnValue(0),
    hasActiveLoanForBook: vi.fn().mockReturnValue(false),
    create: vi.fn().mockImplementation((input) => ({
      id: 99,
      ...input,
      returned_at: null,
      renew_count: 0,
      status: 'ACTIVE',
      note: input.note ?? '',
    })),
    updateRenewal: vi.fn().mockImplementation((id, newDueDate, newRenewCount) => ({
      id,
      loan_code: 'PM-TEST',
      reader_id: 3,
      copy_id: 10,
      librarian_id: 2,
      borrowed_at: '2026-06-01',
      due_date: newDueDate,
      returned_at: null,
      renew_count: newRenewCount,
      status: 'ACTIVE',
      note: '',
    })),
    markReturned: vi.fn().mockImplementation((id, returnedAt) => ({
      id,
      loan_code: 'PM-TEST',
      reader_id: 3,
      copy_id: 10,
      librarian_id: 2,
      borrowed_at: '2026-06-01',
      due_date: '2026-06-15',
      returned_at: returnedAt,
      renew_count: 0,
      status: 'RETURNED',
      note: '',
    })),
    getMaxLoanSequence: vi.fn().mockReturnValue(5),
    countTopBorrowedBooks: vi.fn().mockReturnValue([]),
  };

  const reservationRepo: IReservationRepository = {
    listReservations: vi.fn().mockReturnValue([]),
    findById: vi.fn(),
    countActiveByReader: vi.fn().mockReturnValue(0),
    hasActiveReservationForBook: vi.fn().mockReturnValue(false),
    hasReaderActiveReservationForBook: vi.fn().mockReturnValue(false),
    findOldestPendingByBook: vi.fn().mockReturnValue(undefined),
    findReadyByReaderAndBook: vi.fn().mockReturnValue(undefined),
    findExpired: vi.fn().mockReturnValue([]),
    create: vi.fn(),
    markReady: vi.fn(),
    updateStatus: vi.fn(),
  };

  const fineRepo: IFineRepository = {
    listFines: vi.fn().mockReturnValue([]),
    findById: vi.fn(),
    countUnpaidByReader: vi.fn().mockReturnValue(0),
    create: vi.fn().mockImplementation((input) => ({
      id: 50,
      ...input,
      status: 'UNPAID',
      created_at: '2026-06-20',
      paid_at: null,
    })),
    updateStatus: vi.fn(),
  };

  const auditRepo: IAuditLogRepository = {
    create: vi.fn().mockImplementation((input) => ({ id: 1, ...input, created_at: '2026-06-20' })),
    listRecent: vi.fn().mockReturnValue([]),
  };

  const uow: IUnitOfWork = {
    runInTransaction: <T>(fn: () => T): T => fn(),
  };

  return { userRepo, bookRepo, loanRepo, reservationRepo, fineRepo, auditRepo, uow };
}

describe('LoanService - Unit Tests với Mock Repositories (không dùng CSDL thật)', () => {
  it('issueLoan thành công: tạo phiếu hạn +14 ngày và chuyển bản sao sang BORROWED', () => {
    const repos = createMockRepos();
    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    const loan = service.issueLoan(2, 3, 10, '2026-06-01');
    expect(loan.due_date).toBe('2026-06-15');
    expect(repos.bookRepo.updateCopyStatus).toHaveBeenCalledWith(10, 'BORROWED');
    expect(repos.auditRepo.create).toHaveBeenCalled();
  });

  it('issueLoan bị chặn khi bạn đọc đang mượn đủ 5 cuốn', () => {
    const repos = createMockRepos();
    vi.mocked(repos.loanRepo.countActiveByReader).mockReturnValue(5);
    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    expect(() => service.issueLoan(2, 3, 10, '2026-06-01')).toThrow(AppError);
  });

  it('issueLoan bị chặn khi bạn đọc còn phí phạt chưa đóng', () => {
    const repos = createMockRepos();
    vi.mocked(repos.fineRepo.countUnpaidByReader).mockReturnValue(1);
    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    expect(() => service.issueLoan(2, 3, 10, '2026-06-01')).toThrow('phí phạt');
  });

  it('renewLoan bị chặn khi có người đặt trước đầu sách', () => {
    const repos = createMockRepos();
    vi.mocked(repos.loanRepo.findById).mockReturnValue({
      id: 1,
      loan_code: 'PM-01',
      reader_id: 3,
      copy_id: 10,
      librarian_id: 2,
      borrowed_at: '2026-06-01',
      due_date: '2026-06-15',
      returned_at: null,
      renew_count: 0,
      status: 'ACTIVE',
      note: '',
      book_id: 2,
    });
    vi.mocked(repos.reservationRepo.hasActiveReservationForBook).mockReturnValue(true);

    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    expect(() => service.renewLoan(1, 3, 'READER', '2026-06-10')).toThrow('đặt trước');
  });

  it('renewLoan bị chặn khi sinh viên gia hạn hộ phiếu của sinh viên khác (403)', () => {
    const repos = createMockRepos();
    vi.mocked(repos.loanRepo.findById).mockReturnValue({
      id: 1,
      loan_code: 'PM-01',
      reader_id: 4,
      copy_id: 10,
      librarian_id: 2,
      borrowed_at: '2026-06-01',
      due_date: '2026-06-15',
      returned_at: null,
      renew_count: 0,
      status: 'ACTIVE',
      note: '',
      book_id: 2,
    });

    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    expect(() => service.renewLoan(1, 3, 'READER', '2026-06-10')).toThrow('không có quyền');
  });

  it('returnLoan trễ hạn + có người đặt trước -> tạo Fine + chuyển copy sang RESERVED và reservation sang READY', () => {
    const repos = createMockRepos();
    vi.mocked(repos.loanRepo.findById).mockReturnValue({
      id: 7,
      loan_code: 'PM-07',
      reader_id: 3,
      copy_id: 10,
      librarian_id: 2,
      borrowed_at: '2026-06-01',
      due_date: '2026-06-15',
      returned_at: null,
      renew_count: 0,
      status: 'ACTIVE',
      note: '',
      book_id: 2,
    });
    vi.mocked(repos.reservationRepo.findOldestPendingByBook).mockReturnValue({
      id: 12,
      reader_id: 4,
      book_id: 2,
      held_copy_id: null,
      reserved_at: '2026-06-10',
      expires_at: '2026-07-10',
      status: 'PENDING',
    });

    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    // Trả 2026-06-18 -> trễ 3 ngày -> 15,000đ
    const res = service.returnLoan(7, 2, '2026-06-18', 'GOOD');
    expect(res.fine).not.toBeNull();
    expect(res.fine!.amount).toBe(15_000);
    expect(res.fulfilledReservationId).toBe(12);
    expect(repos.bookRepo.updateCopyStatus).toHaveBeenCalledWith(10, 'RESERVED', 'GOOD');
    expect(repos.reservationRepo.markReady).toHaveBeenCalledWith(12, 10, '2026-06-21');
  });

  it('issueLoan kiểm tra 404 reader / sai role / 404 copy', () => {
    const repos = createMockRepos();
    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    vi.mocked(repos.userRepo.findById).mockReturnValueOnce(undefined);
    expect(() => service.issueLoan(2, 999, 10, '2026-06-01')).toThrow('Không tìm thấy tài khoản');

    vi.mocked(repos.userRepo.findById).mockReturnValueOnce({
      id: 2,
      username: 'thuthu',
      member_code: 'TT001',
      full_name: 'Thủ thư',
      email: 'tt@tlu.vn',
      role: 'LIBRARIAN',
      phone: '',
      status: 'ACTIVE',
      created_at: '',
    });
    expect(() => service.issueLoan(2, 2, 10, '2026-06-01')).toThrow('Bạn đọc');

    vi.mocked(repos.bookRepo.findCopyById).mockReturnValueOnce(undefined);
    expect(() => service.issueLoan(2, 3, 999, '2026-06-01')).toThrow('Không tìm thấy bản sao');
  });

  it('returnLoan với lost=true cộng 150.000đ bồi thường và đặt copy status = LOST', () => {
    const repos = createMockRepos();
    vi.mocked(repos.loanRepo.findById).mockReturnValue({
      id: 8,
      loan_code: 'PM-08',
      reader_id: 3,
      copy_id: 10,
      librarian_id: 2,
      borrowed_at: '2026-06-01',
      due_date: '2026-06-15',
      returned_at: null,
      renew_count: 0,
      status: 'ACTIVE',
      note: '',
      book_id: 2,
    });
    const service = new LoanService(
      repos.userRepo,
      repos.bookRepo,
      repos.loanRepo,
      repos.reservationRepo,
      repos.fineRepo,
      repos.auditRepo,
      repos.uow
    );

    const res = service.returnLoan(8, 2, '2026-06-15', 'GOOD', true);
    expect(res.fine).not.toBeNull();
    expect(res.fine!.amount).toBe(150_000);
    expect(repos.bookRepo.updateCopyStatus).toHaveBeenCalledWith(10, 'LOST');
  });
});
