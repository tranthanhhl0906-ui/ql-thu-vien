import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/server/domain/errors.js';
import {
  IAuditLogRepository,
  IBookRepository,
  ILoanRepository,
  IReservationRepository,
  IUnitOfWork,
  IUserRepository,
} from '../../src/server/repositories/interfaces.js';
import { ReservationService } from '../../src/server/services/reservationService.js';

function createMocks() {
  const bookRepo: IBookRepository = {
    listCategories: vi.fn().mockReturnValue([]),
    findCategoryByCode: vi.fn(),
    createCategory: vi.fn(),
    searchBooks: vi.fn().mockReturnValue([]),
    findBookById: vi.fn().mockReturnValue({
      id: 5,
      isbn: '978-0134494166',
      title: 'Clean Architecture',
      author: 'Robert C. Martin',
      publisher: 'Prentice Hall',
      publish_year: 2017,
      category_id: 1,
      shelf_location: 'Kệ A1-05',
      description: '',
      cover_color: '#7C2D12',
      created_at: '2026-01-01',
      total_copies: 1,
      available_copies: 0,
    }),
    findBookByIsbn: vi.fn(),
    createBook: vi.fn(),
    updateBook: vi.fn(),
    hasLoansOrActiveReservations: vi.fn().mockReturnValue(false),
    deleteBook: vi.fn().mockReturnValue(true),
    listCopiesByBookId: vi.fn().mockReturnValue([]),
    findCopyById: vi.fn(),
    findCopyByBarcode: vi.fn(),
    createCopy: vi.fn(),
    getMaxBarcodeSequence: vi.fn().mockReturnValue(24),
    updateCopyStatus: vi.fn(),
  };

  const loanRepo: ILoanRepository = {
    listLoans: vi.fn().mockReturnValue([]),
    findById: vi.fn(),
    countActiveByReader: vi.fn().mockReturnValue(0),
    countOverdueByReader: vi.fn().mockReturnValue(0),
    hasActiveLoanForBook: vi.fn().mockReturnValue(false),
    create: vi.fn(),
    updateRenewal: vi.fn(),
    markReturned: vi.fn(),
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
    create: vi.fn().mockImplementation((input) => ({
      id: 21,
      ...input,
      held_copy_id: null,
      status: 'PENDING',
    })),
    markReady: vi.fn().mockImplementation((id, heldCopyId, expiresAt) => ({
      id,
      reader_id: 4,
      book_id: 5,
      held_copy_id: heldCopyId,
      reserved_at: '2026-06-01',
      expires_at: expiresAt,
      status: 'READY',
    })),
    updateStatus: vi.fn().mockImplementation((id, status) => ({
      id,
      reader_id: 3,
      book_id: 5,
      held_copy_id: null,
      reserved_at: '2026-06-01',
      expires_at: '2026-07-01',
      status,
    })),
  };

  const auditRepo: IAuditLogRepository = {
    create: vi.fn().mockImplementation((input) => ({ id: 1, ...input, created_at: '2026-06-01' })),
    listRecent: vi.fn().mockReturnValue([]),
  };

  const uow: IUnitOfWork = {
    runInTransaction: <T>(fn: () => T): T => fn(),
  };

  const userRepo: IUserRepository = {
    findAuthByIdentifier: vi.fn(),
    findByUsername: vi.fn(),
    findByEmail: vi.fn(),
    findByMemberCode: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn().mockReturnValue([
      {
        id: 1,
        username: 'admin',
        member_code: 'AD001',
        full_name: 'Admin',
        email: 'admin@thanglong.edu.vn',
        role: 'ADMIN',
        phone: '',
        status: 'ACTIVE',
        created_at: '2026-01-01',
      },
    ]),
    getMaxReaderSequence: vi.fn().mockReturnValue(0),
    create: vi.fn(),
    updateUser: vi.fn(),
    updatePassword: vi.fn(),
    updateStatus: vi.fn(),
    countActiveByRole: vi.fn().mockReturnValue(1),
  };

  return { bookRepo, loanRepo, reservationRepo, auditRepo, uow, userRepo };
}

describe('ReservationService - Unit Tests với Mock Repositories', () => {
  it('listReservations phân tách READER (chỉ xem của mình) và LIBRARIAN (xem tất cả)', () => {
    const m = createMocks();
    const svc = new ReservationService(m.bookRepo, m.loanRepo, m.reservationRepo, m.auditRepo, m.uow, m.userRepo);

    svc.listReservations(3, 'READER');
    expect(m.reservationRepo.listReservations).toHaveBeenCalledWith({ readerId: 3 });

    svc.listReservations(2, 'LIBRARIAN');
    expect(m.reservationRepo.listReservations).toHaveBeenCalledWith();
  });

  it('createReservation ném 404 khi sách không tồn tại', () => {
    const m = createMocks();
    vi.mocked(m.bookRepo.findBookById).mockReturnValue(undefined);
    const svc = new ReservationService(m.bookRepo, m.loanRepo, m.reservationRepo, m.auditRepo, m.uow);

    expect(() => svc.createReservation(3, 999, '2026-06-01')).toThrow(AppError);
  });

  it('createReservation ném 400 khi sách vẫn còn bản sẵn sàng / đã mượn / đã đặt / đủ 3 lượt', () => {
    const m = createMocks();
    const svc = new ReservationService(m.bookRepo, m.loanRepo, m.reservationRepo, m.auditRepo, m.uow);

    vi.mocked(m.bookRepo.findBookById).mockReturnValue({
      id: 5,
      isbn: 'x',
      title: 'A',
      author: 'B',
      publisher: '',
      publish_year: 2020,
      category_id: 1,
      shelf_location: '',
      description: '',
      cover_color: '#000',
      created_at: '',
      total_copies: 2,
      available_copies: 1,
    });
    expect(() => svc.createReservation(3, 5, '2026-06-01')).toThrow('sẵn sàng');

    vi.mocked(m.bookRepo.findBookById).mockReturnValue({
      id: 5,
      isbn: 'x',
      title: 'A',
      author: 'B',
      publisher: '',
      publish_year: 2020,
      category_id: 1,
      shelf_location: '',
      description: '',
      cover_color: '#000',
      created_at: '',
      total_copies: 1,
      available_copies: 0,
    });

    vi.mocked(m.loanRepo.hasActiveLoanForBook).mockReturnValueOnce(true);
    expect(() => svc.createReservation(3, 5, '2026-06-01')).toThrow('đang mượn');

    vi.mocked(m.reservationRepo.hasReaderActiveReservationForBook).mockReturnValueOnce(true);
    expect(() => svc.createReservation(3, 5, '2026-06-01')).toThrow('đặt trước');

    vi.mocked(m.reservationRepo.countActiveByReader).mockReturnValueOnce(3);
    expect(() => svc.createReservation(3, 5, '2026-06-01')).toThrow('tối đa 3');
  });

  it('createReservation thành công đặt hạn hiệu lực 30 ngày', () => {
    const m = createMocks();
    const svc = new ReservationService(m.bookRepo, m.loanRepo, m.reservationRepo, m.auditRepo, m.uow);

    const res = svc.createReservation(3, 5, '2026-06-01');
    expect(res.expires_at).toBe('2026-07-01');
  });

  it('cancelReservation kiểm tra 404, 403 người khác và 400 trạng thái FULFILLED', () => {
    const m = createMocks();
    const svc = new ReservationService(m.bookRepo, m.loanRepo, m.reservationRepo, m.auditRepo, m.uow);

    vi.mocked(m.reservationRepo.findById).mockReturnValueOnce(undefined);
    expect(() => svc.cancelReservation(99, 3, 'READER')).toThrow('Không tìm thấy');

    vi.mocked(m.reservationRepo.findById).mockReturnValueOnce({
      id: 10,
      reader_id: 4,
      book_id: 5,
      held_copy_id: null,
      reserved_at: '2026-06-01',
      expires_at: '2026-07-01',
      status: 'PENDING',
    });
    expect(() => svc.cancelReservation(10, 3, 'READER')).toThrow('không có quyền');

    vi.mocked(m.reservationRepo.findById).mockReturnValueOnce({
      id: 10,
      reader_id: 3,
      book_id: 5,
      held_copy_id: null,
      reserved_at: '2026-06-01',
      expires_at: '2026-07-01',
      status: 'FULFILLED',
    });
    expect(() => svc.cancelReservation(10, 3, 'READER')).toThrow('đang chờ hoặc sẵn sàng');
  });

  it('cancelReservation phiếu READY: chuyển sang người kế tiếp nếu có, hoặc AVAILABLE nếu hết hàng đợi', () => {
    const m = createMocks();
    const svc = new ReservationService(m.bookRepo, m.loanRepo, m.reservationRepo, m.auditRepo, m.uow);

    // Trường hợp 1: có người kế tiếp
    vi.mocked(m.reservationRepo.findById).mockReturnValueOnce({
      id: 10,
      reader_id: 3,
      book_id: 5,
      held_copy_id: 8,
      reserved_at: '2026-06-01',
      expires_at: '2026-06-04',
      status: 'READY',
    });
    vi.mocked(m.reservationRepo.findOldestPendingByBook).mockReturnValueOnce({
      id: 11,
      reader_id: 4,
      book_id: 5,
      held_copy_id: null,
      reserved_at: '2026-06-02',
      expires_at: '2026-07-02',
      status: 'PENDING',
    });

    svc.cancelReservation(10, 3, 'READER', '2026-06-03');
    expect(m.bookRepo.updateCopyStatus).toHaveBeenCalledWith(8, 'RESERVED', undefined);
    expect(m.reservationRepo.markReady).toHaveBeenCalledWith(11, 8, '2026-06-06');

    // Trường hợp 2: không còn ai chờ -> trả copy về AVAILABLE
    vi.mocked(m.reservationRepo.findById).mockReturnValueOnce({
      id: 11,
      reader_id: 4,
      book_id: 5,
      held_copy_id: 8,
      reserved_at: '2026-06-02',
      expires_at: '2026-06-06',
      status: 'READY',
    });
    vi.mocked(m.reservationRepo.findOldestPendingByBook).mockReturnValueOnce(undefined);

    svc.cancelReservation(11, 4, 'READER', '2026-06-04');
    expect(m.bookRepo.updateCopyStatus).toHaveBeenCalledWith(8, 'AVAILABLE', undefined);
  });

  it('expireStaleReservations xử lý PENDING quá hạn và READY quá hạn (promote hoặc release)', () => {
    const m = createMocks();
    const svc = new ReservationService(m.bookRepo, m.loanRepo, m.reservationRepo, m.auditRepo, m.uow, m.userRepo);

    // Không có phiếu quá hạn
    expect(svc.expireStaleReservations('2026-06-10')).toBe(0);

    // Có 1 PENDING quá hạn và 1 READY quá hạn (có người thứ 3 còn hạn đang chờ)
    vi.mocked(m.reservationRepo.findExpired).mockReturnValueOnce([
      {
        id: 30,
        reader_id: 3,
        book_id: 5,
        held_copy_id: null,
        reserved_at: '2026-05-01',
        expires_at: '2026-05-31',
        status: 'PENDING',
      },
      {
        id: 31,
        reader_id: 4,
        book_id: 5,
        held_copy_id: 12,
        reserved_at: '2026-06-01',
        expires_at: '2026-06-04',
        status: 'READY',
      },
    ]);
    vi.mocked(m.reservationRepo.findOldestPendingByBook).mockReturnValueOnce({
      id: 32,
      reader_id: 5,
      book_id: 5,
      held_copy_id: null,
      reserved_at: '2026-06-03',
      expires_at: '2026-07-03',
      status: 'PENDING',
    });

    const count = svc.expireStaleReservations('2026-06-10');
    expect(count).toBe(2);
    expect(m.reservationRepo.updateStatus).toHaveBeenCalledWith(30, 'EXPIRED');
    expect(m.reservationRepo.updateStatus).toHaveBeenCalledWith(31, 'EXPIRED');
    expect(m.reservationRepo.markReady).toHaveBeenCalledWith(32, 12, '2026-06-13');
    expect(m.auditRepo.create).toHaveBeenCalled();

    // READY quá hạn khi không còn ai chờ -> trả về AVAILABLE
    vi.mocked(m.reservationRepo.findExpired).mockReturnValueOnce([
      {
        id: 32,
        reader_id: 5,
        book_id: 5,
        held_copy_id: 12,
        reserved_at: '2026-06-03',
        expires_at: '2026-06-13',
        status: 'READY',
      },
    ]);
    vi.mocked(m.reservationRepo.findOldestPendingByBook).mockReturnValueOnce(undefined);

    const count2 = svc.expireStaleReservations('2026-06-14');
    expect(count2).toBe(1);
    expect(m.bookRepo.updateCopyStatus).toHaveBeenCalledWith(12, 'AVAILABLE', undefined);
  });
});
