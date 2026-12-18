import { formatBarcode } from '../domain/codeFormat.js';
import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import {
  BookCopyRecord,
  BookRecord,
  CategoryRecord,
  CopyCondition,
  IAuditLogRepository,
  IBookRepository,
  IReservationRepository,
  IUnitOfWork,
  UserRole,
} from '../repositories/interfaces.js';
import { releaseOrPromoteCopy } from './reservationQueue.js';

export class BookService {
  constructor(
    private readonly bookRepo: IBookRepository,
    private readonly auditRepo: IAuditLogRepository,
    private readonly uow: IUnitOfWork,
    private readonly reservationRepo?: IReservationRepository
  ) {}

  listCategories(): CategoryRecord[] {
    return this.bookRepo.listCategories();
  }

  createCategory(
    actorId: number,
    input: { code: string; name: string; description?: string }
  ): CategoryRecord {
    const code = input.code.trim().toUpperCase();
    const name = input.name.trim();
    if (this.bookRepo.findCategoryByCode(code)) {
      throw new AppError(`Mã thể loại "${code}" đã tồn tại.`, 409);
    }
    const created = this.bookRepo.createCategory({
      code,
      name,
      description: input.description?.trim() ?? '',
    });
    this.auditRepo.create({
      actor_id: actorId,
      action: 'CREATE_CATEGORY',
      entity_type: 'category',
      entity_id: created.id,
      detail: `Thêm thể loại ${created.code} - ${created.name}`,
    });
    return created;
  }

  searchBooks(query?: string, categoryId?: number): BookRecord[] {
    return this.bookRepo.searchBooks(query, categoryId);
  }

  getBookDetail(bookId: number): { book: BookRecord; copies: BookCopyRecord[] } {
    const book = this.bookRepo.findBookById(bookId);
    if (!book) {
      throw new AppError('Không tìm thấy đầu sách.', 404);
    }
    const copies = this.bookRepo.listCopiesByBookId(bookId);
    return { book, copies };
  }

  createBook(
    actorId: number,
    input: {
      isbn: string;
      title: string;
      author: string;
      publisher?: string;
      publish_year: number;
      category_id: number;
      shelf_location?: string;
      description?: string;
      cover_color?: string;
      cover_url?: string;
      cover_price?: number;
      initial_copies?: number;
    }
  ): { book: BookRecord; copies: BookCopyRecord[] } {
    return this.uow.runInTransaction(() => {
      if (this.bookRepo.findBookByIsbn(input.isbn.trim())) {
        throw new AppError(`ISBN "${input.isbn}" đã tồn tại trong thư viện.`, 409);
      }

      const book = this.bookRepo.createBook({
        isbn: input.isbn.trim(),
        title: input.title.trim(),
        author: input.author.trim(),
        publisher: input.publisher?.trim() ?? '',
        publish_year: input.publish_year,
        category_id: input.category_id,
        shelf_location: input.shelf_location?.trim() ?? 'Kệ mới',
        description: input.description?.trim() ?? '',
        cover_color: input.cover_color ?? '#132238',
        cover_url: input.cover_url?.trim() ?? '',
        cover_price: input.cover_price ?? 150_000,
      });

      const initialCount = Math.max(0, Math.min(20, input.initial_copies ?? 1));
      let nextSeq = this.bookRepo.getMaxBarcodeSequence() + 1;
      for (let i = 1; i <= initialCount; i++) {
        const barcode = formatBarcode(nextSeq++);
        this.bookRepo.createCopy({ book_id: book.id, barcode, condition: 'NEW' });
      }

      this.auditRepo.create({
        actor_id: actorId,
        action: 'CREATE_BOOK',
        entity_type: 'book',
        entity_id: book.id,
        detail: `Thêm đầu sách "${book.title}" (${initialCount} bản sao)`,
      });

      return this.getBookDetail(book.id);
    });
  }

  updateBook(
    actorId: number,
    bookId: number,
    input: Partial<{
      title: string;
      author: string;
      publisher: string;
      publish_year: number;
      category_id: number;
      shelf_location: string;
      description: string;
      cover_color: string;
      cover_url: string;
      cover_price: number;
    }>
  ): BookRecord {
    const updated = this.bookRepo.updateBook(bookId, input);
    if (!updated) {
      throw new AppError('Không tìm thấy đầu sách cần cập nhật.', 404);
    }
    this.auditRepo.create({
      actor_id: actorId,
      action: 'UPDATE_BOOK',
      entity_type: 'book',
      entity_id: bookId,
      detail: `Cập nhật thông tin đầu sách "${updated.title}"`,
    });
    return updated;
  }

  addCopy(
    actorId: number,
    bookId: number,
    barcode?: string,
    condition: CopyCondition = 'NEW'
  ): BookCopyRecord {
    return this.uow.runInTransaction(() => {
      const book = this.bookRepo.findBookById(bookId);
      if (!book) {
        throw new AppError('Không tìm thấy đầu sách.', 404);
      }
      const finalBarcode =
        barcode && barcode.trim().length > 0
          ? barcode.trim()
          : formatBarcode(this.bookRepo.getMaxBarcodeSequence() + 1);
      if (this.bookRepo.findCopyByBarcode(finalBarcode)) {
        throw new AppError(`Mã vạch "${finalBarcode}" đã tồn tại.`, 409);
      }
      const copy = this.bookRepo.createCopy({
        book_id: bookId,
        barcode: finalBarcode,
        condition,
      });
      this.auditRepo.create({
        actor_id: actorId,
        action: 'ADD_COPY',
        entity_type: 'book_copy',
        entity_id: copy.id,
        detail: `Thêm bản sao ${copy.barcode} cho sách "${book.title}"`,
      });
      return copy;
    });
  }

  updateCopy(
    actorId: number,
    copyId: number,
    input: { condition?: CopyCondition; status?: 'AVAILABLE' | 'LOST' | 'DISPOSED' }
  ): BookCopyRecord {
    return this.uow.runInTransaction(() => {
      const existing = this.bookRepo.findCopyById(copyId);
      if (!existing) {
        throw new AppError('Không tìm thấy bản sao sách.', 404);
      }
      if (input.status && (existing.status === 'BORROWED' || existing.status === 'RESERVED')) {
        throw new AppError(
          'Không thể đổi trạng thái trực tiếp khi bản sao đang mượn hoặc đang giữ chỗ.',
          409
        );
      }
      const nextStatus = input.status ?? existing.status;
      const nextCondition = input.condition ?? existing.condition;
      this.bookRepo.updateCopyStatus(copyId, nextStatus, nextCondition);
      this.auditRepo.create({
        actor_id: actorId,
        action: 'UPDATE_COPY',
        entity_type: 'book_copy',
        entity_id: copyId,
        detail: `Cập nhật bản sao ${existing.barcode} (${nextCondition}, ${nextStatus})`,
      });
      // Bản sao vừa được sửa xong (hết DAMAGED) hoặc đưa lại lên kệ: ưu tiên giao cho người đặt trước
      if (
        this.reservationRepo &&
        nextStatus === 'AVAILABLE' &&
        nextCondition !== 'DAMAGED' &&
        (existing.status !== 'AVAILABLE' || existing.condition === 'DAMAGED')
      ) {
        releaseOrPromoteCopy(
          { bookRepo: this.bookRepo, reservationRepo: this.reservationRepo },
          copyId,
          existing.book_id,
          getTodayIso(),
          nextCondition
        );
      }
      return this.bookRepo.findCopyById(copyId)!;
    });
  }

  deleteBook(actorId: number, actorRole: UserRole, bookId: number): void {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên mới có quyền xóa đầu sách khỏi kho.', 403);
    }
    this.uow.runInTransaction(() => {
      const book = this.bookRepo.findBookById(bookId);
      if (!book) {
        throw new AppError('Không tìm thấy đầu sách cần xóa.', 404);
      }
      if (this.bookRepo.hasLoansOrActiveReservations(bookId)) {
        throw new AppError('Không thể xóa đầu sách đã có lịch sử mượn hoặc đặt trước.', 409);
      }
      this.bookRepo.deleteBook(bookId);
      this.auditRepo.create({
        actor_id: actorId,
        action: 'DELETE_BOOK',
        entity_type: 'book',
        entity_id: bookId,
        detail: `Xóa đầu sách "${book.title}" (ISBN: ${book.isbn})`,
      });
    });
  }
}
