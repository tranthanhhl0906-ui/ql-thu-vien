import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/server/domain/errors.js';
import {
  IAuditLogRepository,
  IBookRepository,
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
  IUnitOfWork,
} from '../../src/server/repositories/interfaces.js';
import { BookService } from '../../src/server/services/bookService.js';
import { ReportService } from '../../src/server/services/reportService.js';

function createBookMocks() {
  const bookRepo: IBookRepository = {
    listCategories: vi.fn().mockReturnValue([]),
    findCategoryByCode: vi.fn().mockReturnValue(undefined),
    createCategory: vi.fn().mockImplementation((input) => ({ id: 11, ...input })),
    searchBooks: vi.fn().mockReturnValue([]),
    findBookById: vi.fn(),
    findBookByIsbn: vi.fn().mockReturnValue(undefined),
    createBook: vi.fn().mockImplementation((input) => ({ id: 31, created_at: '2026-12-18', ...input })),
    updateBook: vi.fn(),
    hasLoansOrActiveReservations: vi.fn().mockReturnValue(false),
    deleteBook: vi.fn().mockReturnValue(true),
    listCopiesByBookId: vi.fn().mockReturnValue([]),
    findCopyById: vi.fn(),
    findCopyByBarcode: vi.fn().mockReturnValue(undefined),
    createCopy: vi.fn().mockImplementation((input) => ({
      id: 101,
      status: 'AVAILABLE',
      acquired_at: '2026-12-18',
      ...input,
    })),
    getMaxBarcodeSequence: vi.fn().mockReturnValue(9),
    updateCopyStatus: vi.fn(),
  };
  const auditRepo: IAuditLogRepository = {
    create: vi.fn().mockImplementation((x) => ({ id: 1, ...x, created_at: '2026-12-18' })),
    listRecent: vi.fn().mockReturnValue([]),
  };
  const uow: IUnitOfWork = {
    runInTransaction: vi.fn((fn) => fn()),
  };
  return { bookRepo, auditRepo, uow, svc: new BookService(bookRepo, auditRepo, uow) };
}

describe('BookService & ReportService - Unit Tests Danh mục, Bản sao & Thống kê', () => {
  it('createCategory chuẩn hóa mã in hoa, ghi audit và ném 409 khi trùng mã', () => {
    const { bookRepo, auditRepo, svc } = createBookMocks();
    const cat = svc.createCategory(2, { code: '  khtn ', name: 'Khoa học tự nhiên', description: 'Vật lý & Toán' });
    expect(cat.code).toBe('KHTN');
    expect(auditRepo.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'CREATE_CATEGORY' }));

    vi.mocked(bookRepo.findCategoryByCode).mockReturnValueOnce(cat);
    expect(() => svc.createCategory(2, { code: 'khtn', name: 'Trùng' })).toThrow('đã tồn tại');
  });

  it('getBookDetail trả về đầu sách + bản sao và ném 404 khi không tồn tại', () => {
    const { bookRepo, svc } = createBookMocks();
    const book = {
      id: 1,
      isbn: '978-0133943030',
      title: 'Software Engineering',
      author: 'Ian Sommerville',
      publisher: 'Pearson',
      publish_year: 2015,
      category_id: 1,
      shelf_location: 'Kệ A1',
      description: '',
      cover_color: '#132238',
      created_at: '2026-12-18',
    };
    const copies = [
      { id: 1, book_id: 1, barcode: 'TLU-BK-001', condition: 'GOOD' as const, status: 'AVAILABLE' as const, acquired_at: '2026-12-18' },
    ];
    vi.mocked(bookRepo.findBookById).mockReturnValueOnce(book).mockReturnValueOnce(undefined);
    vi.mocked(bookRepo.listCopiesByBookId).mockReturnValueOnce(copies);

    const detail = svc.getBookDetail(1);
    expect(detail.book.title).toBe('Software Engineering');
    expect(detail.copies).toHaveLength(1);
    expect(() => svc.getBookDetail(999)).toThrow('Không tìm thấy đầu sách');
  });

  it('createBook tạo đầu sách + sinh mã vạch tuần tự và chặn trùng ISBN (409)', () => {
    const { bookRepo, auditRepo, uow, svc } = createBookMocks();
    vi.mocked(bookRepo.findBookById).mockReturnValue({
      id: 31,
      isbn: '978-6040000001',
      title: 'Lập trình Web Hiện đại',
      author: 'Nguyễn Văn A',
      publisher: 'NXB GD',
      publish_year: 2025,
      category_id: 1,
      shelf_location: 'Kệ D1',
      description: '',
      cover_color: '#132238',
      created_at: '2026-12-18',
    });

    svc.createBook(2, {
      isbn: '978-6040000001',
      title: 'Lập trình Web Hiện đại',
      author: 'Nguyễn Văn A',
      publish_year: 2025,
      category_id: 1,
      initial_copies: 2,
    });

    expect(uow.runInTransaction).toHaveBeenCalledTimes(1);
    expect(bookRepo.createCopy).toHaveBeenNthCalledWith(1, { book_id: 31, barcode: 'TLU-BK-010', condition: 'NEW' });
    expect(bookRepo.createCopy).toHaveBeenNthCalledWith(2, { book_id: 31, barcode: 'TLU-BK-011', condition: 'NEW' });
    expect(auditRepo.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'CREATE_BOOK' }));

    vi.mocked(bookRepo.findBookByIsbn).mockReturnValueOnce(bookRepo.findBookById(31));
    expect(() =>
      svc.createBook(2, {
        isbn: '978-6040000001',
        title: 'Sách Trùng',
        author: 'A',
        publish_year: 2025,
        category_id: 1,
      })
    ).toThrow('đã tồn tại');
  });

  it('createBook giới hạn số bản sao khởi tạo trong khoảng an toàn [0..20]', () => {
    const { bookRepo, svc } = createBookMocks();
    vi.mocked(bookRepo.findBookById).mockImplementation((id) => ({
      id,
      isbn: `isbn-${id}`,
      title: 'Book',
      author: 'Author',
      publisher: '',
      publish_year: 2025,
      category_id: 1,
      shelf_location: 'Kệ mới',
      description: '',
      cover_color: '#132238',
      created_at: '2026-12-18',
    }));

    svc.createBook(2, {
      isbn: '978-0001',
      title: 'Zero Copy',
      author: 'A',
      publish_year: 2025,
      category_id: 1,
      initial_copies: -5,
    });
    expect(bookRepo.createCopy).toHaveBeenCalledTimes(0);

    svc.createBook(2, {
      isbn: '978-0002',
      title: 'Capped 20',
      author: 'B',
      publish_year: 2025,
      category_id: 1,
      initial_copies: 50,
    });
    expect(bookRepo.createCopy).toHaveBeenCalledTimes(20);
  });

  it('updateBook cập nhật thông tin đầu sách và ném 404 nếu sách không tồn tại', () => {
    const { bookRepo, auditRepo, svc } = createBookMocks();
    vi.mocked(bookRepo.updateBook)
      .mockReturnValueOnce({
        id: 1,
        isbn: '978-1',
        title: 'Updated Title',
        author: 'Author',
        publisher: '',
        publish_year: 2025,
        category_id: 1,
        shelf_location: 'Kệ Z9',
        description: '',
        cover_color: '#132238',
        created_at: '2026-12-18',
      })
      .mockReturnValueOnce(undefined);

    const updated = svc.updateBook(2, 1, { shelf_location: 'Kệ Z9' });
    expect(updated.shelf_location).toBe('Kệ Z9');
    expect(auditRepo.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'UPDATE_BOOK' }));
    expect(() => svc.updateBook(2, 999, { title: 'Missing' })).toThrow('Không tìm thấy đầu sách');
  });

  it('addCopy tự sinh mã vạch hoặc dùng mã tùy chỉnh, ném 404/409 khi không hợp lệ', () => {
    const { bookRepo, svc } = createBookMocks();
    vi.mocked(bookRepo.findBookById)
      .mockReturnValueOnce(undefined)
      .mockReturnValue({
        id: 5,
        isbn: '978-5',
        title: 'Clean Architecture',
        author: 'Robert Martin',
        publisher: '',
        publish_year: 2017,
        category_id: 1,
        shelf_location: 'A1',
        description: '',
        cover_color: '#132238',
        created_at: '2026-12-18',
      });

    expect(() => svc.addCopy(2, 999)).toThrow('Không tìm thấy đầu sách');

    const autoCopy = svc.addCopy(2, 5);
    expect(autoCopy.barcode).toBe('TLU-BK-010');

    vi.mocked(bookRepo.findCopyByBarcode).mockReturnValueOnce(autoCopy);
    expect(() => svc.addCopy(2, 5, 'TLU-BK-010')).toThrow('đã tồn tại');
  });

  it('updateCopy cập nhật tình trạng bản sao và chặn đổi trạng thái khi đang BORROWED/RESERVED (409)', () => {
    const { bookRepo, svc } = createBookMocks();
    vi.mocked(bookRepo.findCopyById)
      .mockReturnValueOnce(undefined)
      .mockReturnValueOnce({
        id: 10,
        book_id: 1,
        barcode: 'TLU-BK-010',
        condition: 'GOOD',
        status: 'BORROWED',
        acquired_at: '2026-12-18',
      })
      .mockReturnValueOnce({
        id: 11,
        book_id: 1,
        barcode: 'TLU-BK-011',
        condition: 'GOOD',
        status: 'AVAILABLE',
        acquired_at: '2026-12-18',
      })
      .mockReturnValueOnce({
        id: 11,
        book_id: 1,
        barcode: 'TLU-BK-011',
        condition: 'DAMAGED',
        status: 'LOST',
        acquired_at: '2026-12-18',
      });

    expect(() => svc.updateCopy(2, 999, { status: 'LOST' })).toThrow('Không tìm thấy bản sao');
    expect(() => svc.updateCopy(2, 10, { status: 'AVAILABLE' })).toThrow('đang mượn hoặc đang giữ chỗ');

    const updated = svc.updateCopy(2, 11, { condition: 'DAMAGED', status: 'LOST' });
    expect(updated.condition).toBe('DAMAGED');
    expect(updated.status).toBe('LOST');
  });

  it('deleteBook chặn Thủ thư/Bạn đọc (403), sách không tồn tại (404) và sách đã có giao dịch (409)', () => {
    const { bookRepo, svc } = createBookMocks();
    expect(() => svc.deleteBook(2, 'LIBRARIAN', 1)).toThrow('Chỉ Quản trị viên');
    expect(() => svc.deleteBook(3, 'READER', 1)).toThrow(AppError);

    vi.mocked(bookRepo.findBookById).mockReturnValueOnce(undefined).mockReturnValueOnce({
      id: 1,
      isbn: '978-1',
      title: 'Used Book',
      author: 'Author',
      publisher: '',
      publish_year: 2020,
      category_id: 1,
      shelf_location: 'A1',
      description: '',
      cover_color: '#132238',
      created_at: '2026-12-18',
    });
    expect(() => svc.deleteBook(1, 'ADMIN', 999)).toThrow('Không tìm thấy đầu sách');

    vi.mocked(bookRepo.hasLoansOrActiveReservations).mockReturnValueOnce(true);
    expect(() => svc.deleteBook(1, 'ADMIN', 1)).toThrow('lịch sử mượn hoặc đặt trước');
  });

  it('deleteBook cho phép ADMIN xóa đầu sách chưa có giao dịch và ghi nhận DELETE_BOOK', () => {
    const { bookRepo, auditRepo, svc } = createBookMocks();
    vi.mocked(bookRepo.findBookById).mockReturnValueOnce({
      id: 88,
      isbn: '978-6041234567',
      title: 'Unused Book',
      author: 'Author',
      publisher: '',
      publish_year: 2024,
      category_id: 1,
      shelf_location: 'B2',
      description: '',
      cover_color: '#132238',
      created_at: '2026-12-18',
    });

    svc.deleteBook(1, 'ADMIN', 88);
    expect(bookRepo.deleteBook).toHaveBeenCalledWith(88);
    expect(auditRepo.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'DELETE_BOOK', entity_id: 88 }));
  });

  it('ReportService.getSummary tổng hợp chuẩn KPIs, sách quá hạn, đặt trước và tiền phạt', () => {
    const bookRepo = {
      searchBooks: vi.fn().mockReturnValue([
        { id: 1, category_id: 1, total_copies: 4, available_copies: 2 },
        { id: 2, category_id: 2, total_copies: 2, available_copies: 1 },
      ]),
      listCategories: vi.fn().mockReturnValue([
        { id: 1, code: 'CNPM', name: 'Công nghệ phần mềm', description: '' },
        { id: 2, code: 'CSDL', name: 'Cơ sở dữ liệu', description: '' },
      ]),
    } as unknown as IBookRepository;
    const loanRepo = {
      listLoans: vi.fn().mockReturnValue([
        { id: 1, loan_code: 'PM-2026-0001', due_date: '2026-12-10', status: 'ACTIVE' },
        { id: 2, loan_code: 'PM-2026-0002', due_date: '2026-12-25', status: 'ACTIVE' },
      ]),
      countTopBorrowedBooks: vi.fn().mockReturnValue([{ book_id: 1, title: 'SE', author: 'Ian', borrow_count: 5 }]),
    } as unknown as ILoanRepository;
    const reservationRepo = {
      listReservations: vi.fn().mockReturnValue([
        { id: 1, status: 'PENDING' },
        { id: 2, status: 'READY' },
        { id: 3, status: 'CANCELLED' },
      ]),
    } as unknown as IReservationRepository;
    const fineRepo = {
      listFines: vi.fn().mockReturnValue([
        { id: 1, amount: 45_000, status: 'UNPAID' },
        { id: 2, amount: 15_000, status: 'PAID' },
        { id: 3, amount: 10_000, status: 'WAIVED' },
      ]),
    } as unknown as IFineRepository;
    const auditRepo = {
      listRecent: vi.fn().mockReturnValue([{ id: 1, action: 'ISSUE_LOAN' }]),
    } as unknown as IAuditLogRepository;

    const reportSvc = new ReportService(bookRepo, loanRepo, reservationRepo, fineRepo, auditRepo);
    const summary = reportSvc.getSummary('2026-12-18');

    expect(summary.kpis).toEqual({
      totalTitles: 2,
      totalCopies: 6,
      availableCopies: 3,
      activeLoansCount: 2,
      overdueLoansCount: 1,
      pendingReservationsCount: 2,
      unpaidFinesTotal: 45_000,
      paidFinesTotal: 15_000,
    });
    expect(summary.categoryStats[0]).toEqual({ id: 1, name: 'Công nghệ phần mềm', bookCount: 1, copyCount: 4 });
    expect(summary.overdueLoans).toHaveLength(1);
    expect(summary.topBooks).toHaveLength(1);
  });
});
