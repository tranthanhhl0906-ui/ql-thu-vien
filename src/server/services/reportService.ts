import {
  IAuditLogRepository,
  IBookRepository,
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
} from '../repositories/interfaces.js';
import { getTodayIso } from '../repositories/sqlite/seed.js';

export class ReportService {
  constructor(
    private readonly bookRepo: IBookRepository,
    private readonly loanRepo: ILoanRepository,
    private readonly reservationRepo: IReservationRepository,
    private readonly fineRepo: IFineRepository,
    private readonly auditRepo: IAuditLogRepository
  ) {}

  getSummary(today: string = getTodayIso()) {
    const books = this.bookRepo.searchBooks();
    const categories = this.bookRepo.listCategories();
    const activeLoans = this.loanRepo.listLoans({ status: 'ACTIVE' });
    const overdueLoans = activeLoans.filter((l) => l.due_date < today);
    const allFines = this.fineRepo.listFines();
    const reservations = this.reservationRepo.listReservations();

    const totalCopies = books.reduce((sum, b) => sum + Number(b.total_copies ?? 0), 0);
    const availableCopies = books.reduce((sum, b) => sum + Number(b.available_copies ?? 0), 0);
    const unpaidFinesTotal = allFines
      .filter((f) => f.status === 'UNPAID')
      .reduce((sum, f) => sum + f.amount, 0);
    const paidFinesTotal = allFines
      .filter((f) => f.status === 'PAID')
      .reduce((sum, f) => sum + f.amount, 0);

    const categoryStats = categories.map((cat) => {
      const catBooks = books.filter((b) => b.category_id === cat.id);
      return {
        id: cat.id,
        name: cat.name,
        bookCount: catBooks.length,
        copyCount: catBooks.reduce((s, b) => s + Number(b.total_copies ?? 0), 0),
      };
    });

    return {
      kpis: {
        totalTitles: books.length,
        totalCopies,
        availableCopies,
        activeLoansCount: activeLoans.length,
        overdueLoansCount: overdueLoans.length,
        pendingReservationsCount: reservations.filter(
          (r) => r.status === 'PENDING' || r.status === 'READY'
        ).length,
        unpaidFinesTotal,
        paidFinesTotal,
      },
      categoryStats,
      overdueLoans,
      topBooks: this.loanRepo.countTopBorrowedBooks(5),
      recentAudits: this.auditRepo.listRecent(8),
    };
  }
}
