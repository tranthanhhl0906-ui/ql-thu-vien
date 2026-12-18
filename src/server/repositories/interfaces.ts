export type UserRole = 'READER' | 'LIBRARIAN' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'LOCKED';
export type CopyCondition = 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';
export type CopyStatus = 'AVAILABLE' | 'BORROWED' | 'RESERVED' | 'LOST';
export type LoanStatus = 'ACTIVE' | 'RETURNED';
export type ReservationStatus = 'PENDING' | 'READY' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';
export type FineStatus = 'UNPAID' | 'PAID' | 'WAIVED';

export interface UserRecord {
  id: number;
  username: string;
  member_code: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  phone: string;
  status: UserStatus;
  created_at: string;
}

export type PublicUserRecord = Omit<UserRecord, 'password_hash'>;

export interface CategoryRecord {
  id: number;
  code: string;
  name: string;
  description: string;
}

export interface BookRecord {
  id: number;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publish_year: number;
  category_id: number;
  category_name?: string;
  shelf_location: string;
  description: string;
  cover_color: string;
  created_at: string;
  total_copies?: number;
  available_copies?: number;
}

export interface BookCopyRecord {
  id: number;
  book_id: number;
  barcode: string;
  condition: CopyCondition;
  status: CopyStatus;
  acquired_at: string;
  book_title?: string;
}

export interface LoanRecord {
  id: number;
  loan_code: string;
  reader_id: number;
  copy_id: number;
  librarian_id: number;
  borrowed_at: string;
  due_date: string;
  returned_at: string | null;
  renew_count: number;
  status: LoanStatus;
  note: string;
  reader_name?: string;
  reader_code?: string;
  book_id?: number;
  book_title?: string;
  barcode?: string;
  librarian_name?: string;
}

export interface ReservationRecord {
  id: number;
  reader_id: number;
  book_id: number;
  held_copy_id: number | null;
  reserved_at: string;
  expires_at: string;
  status: ReservationStatus;
  reader_name?: string;
  reader_code?: string;
  book_title?: string;
  isbn?: string;
}

export interface FineRecord {
  id: number;
  loan_id: number;
  reader_id: number;
  days_late: number;
  amount: number;
  reason: string;
  status: FineStatus;
  created_at: string;
  paid_at: string | null;
  loan_code?: string;
  reader_name?: string;
  reader_code?: string;
  book_title?: string;
}

export interface AuditLogRecord {
  id: number;
  actor_id: number;
  action: string;
  entity_type: string;
  entity_id: number;
  detail: string;
  created_at: string;
  actor_name?: string;
}

export interface IUnitOfWork {
  runInTransaction<T>(fn: () => T): T;
}

export interface IUserRepository {
  findAuthByIdentifier(identifier: string): UserRecord | undefined;
  findByUsername(username: string): PublicUserRecord | undefined;
  findByEmail(email: string): PublicUserRecord | undefined;
  findByMemberCode(memberCode: string): PublicUserRecord | undefined;
  findById(id: number): PublicUserRecord | undefined;
  findAll(role?: UserRole): PublicUserRecord[];
  getMaxReaderSequence(): number;
  create(input: Omit<UserRecord, 'id' | 'created_at'>): PublicUserRecord;
  updateUser(
    id: number,
    input: Partial<{ full_name: string; phone: string; role: UserRole }>
  ): PublicUserRecord | undefined;
  updatePassword(id: number, passwordHash: string): void;
  updateStatus(id: number, status: UserStatus): PublicUserRecord | undefined;
  countActiveByRole(role: UserRole): number;
}

export interface IBookRepository {
  listCategories(): CategoryRecord[];
  findCategoryByCode(code: string): CategoryRecord | undefined;
  createCategory(input: { code: string; name: string; description: string }): CategoryRecord;
  searchBooks(query?: string, categoryId?: number): BookRecord[];
  findBookById(id: number): BookRecord | undefined;
  findBookByIsbn(isbn: string): BookRecord | undefined;
  createBook(input: {
    isbn: string;
    title: string;
    author: string;
    publisher: string;
    publish_year: number;
    category_id: number;
    shelf_location: string;
    description: string;
    cover_color: string;
  }): BookRecord;
  updateBook(
    id: number,
    input: Partial<{
      title: string;
      author: string;
      publisher: string;
      publish_year: number;
      category_id: number;
      shelf_location: string;
      description: string;
      cover_color: string;
    }>
  ): BookRecord | undefined;
  hasLoansOrActiveReservations(bookId: number): boolean;
  deleteBook(id: number): boolean;
  listCopiesByBookId(bookId: number): BookCopyRecord[];
  findCopyById(copyId: number): BookCopyRecord | undefined;
  findCopyByBarcode(barcode: string): BookCopyRecord | undefined;
  createCopy(input: {
    book_id: number;
    barcode: string;
    condition: CopyCondition;
  }): BookCopyRecord;
  getMaxBarcodeSequence(): number;
  updateCopyStatus(copyId: number, status: CopyStatus, condition?: CopyCondition): void;
}

export interface ILoanRepository {
  listLoans(filter?: { readerId?: number; status?: LoanStatus }): LoanRecord[];
  findById(id: number): LoanRecord | undefined;
  countActiveByReader(readerId: number): number;
  countOverdueByReader(readerId: number, today: string): number;
  hasActiveLoanForBook(readerId: number, bookId: number): boolean;
  create(input: {
    loan_code: string;
    reader_id: number;
    copy_id: number;
    librarian_id: number;
    borrowed_at: string;
    due_date: string;
    note?: string;
  }): LoanRecord;
  updateRenewal(id: number, newDueDate: string, newRenewCount: number): LoanRecord | undefined;
  markReturned(id: number, returnedAt: string): LoanRecord | undefined;
  getMaxLoanSequence(year: string): number;
  countTopBorrowedBooks(limit?: number): Array<{ book_id: number; title: string; author: string; borrow_count: number }>;
}

export interface IReservationRepository {
  listReservations(filter?: { readerId?: number; bookId?: number }): ReservationRecord[];
  findById(id: number): ReservationRecord | undefined;
  countActiveByReader(readerId: number): number;
  hasActiveReservationForBook(bookId: number): boolean;
  hasReaderActiveReservationForBook(readerId: number, bookId: number): boolean;
  findOldestPendingByBook(bookId: number): ReservationRecord | undefined;
  findReadyByReaderAndBook(readerId: number, bookId: number): ReservationRecord | undefined;
  findExpired(today: string): ReservationRecord[];
  create(input: {
    reader_id: number;
    book_id: number;
    reserved_at: string;
    expires_at: string;
  }): ReservationRecord;
  markReady(id: number, heldCopyId: number, expiresAt: string): ReservationRecord | undefined;
  updateStatus(id: number, status: ReservationStatus): ReservationRecord | undefined;
}

export interface IFineRepository {
  listFines(filter?: { readerId?: number; status?: FineStatus }): FineRecord[];
  findById(id: number): FineRecord | undefined;
  countUnpaidByReader(readerId: number): number;
  create(input: {
    loan_id: number;
    days_late: number;
    amount: number;
    reason: string;
  }): FineRecord;
  updateStatus(id: number, status: FineStatus, paidAt?: string | null): FineRecord | undefined;
}

export interface IAuditLogRepository {
  create(input: {
    actor_id: number;
    action: string;
    entity_type: string;
    entity_id: number;
    detail: string;
  }): AuditLogRecord;
  listRecent(limit?: number): AuditLogRecord[];
}
