import { getTodayIso } from '../domain/dateUtils.js';
import {
  IAuditLogRepository,
  IBookRepository,
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
} from '../repositories/interfaces.js';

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

  exportCsv(today: string = getTodayIso()): string {
    const summary = this.getSummary(today);
    const esc = (v: string | number | null | undefined) => {
      let s = String(v ?? '');
      // Chống CSV/Formula injection: ô bắt đầu bằng = + - @ tab CR sẽ bị Excel hiểu là công thức
      if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) {
        s = `'${s}`;
      }
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const lines: string[] = [
      'BAO CAO THONG KE THU VIEN QLTHUVIEN',
      `Ngay xuat,${esc(today)}`,
      '',
      'Chi so KPI,Gia tri',
      `Tong dau sach,${summary.kpis.totalTitles}`,
      `Tong ban sao,${summary.kpis.totalCopies}`,
      `Ban sao san sang,${summary.kpis.availableCopies}`,
      `Phieu dang muon,${summary.kpis.activeLoansCount}`,
      `Phieu qua han,${summary.kpis.overdueLoansCount}`,
      `Dat truoc dang cho,${summary.kpis.pendingReservationsCount}`,
      `Phi phat da thu (VND),${summary.kpis.paidFinesTotal}`,
      `Phi phat chua thu (VND),${summary.kpis.unpaidFinesTotal}`,
      '',
      'The loai,So dau sach,So ban sao',
      ...summary.categoryStats.map((c) => `${esc(c.name)},${c.bookCount},${c.copyCount}`),
      '',
      'Danh sach phieu qua han (Ma phieu,Ban doc,Ma the,Sach,Han tra)',
      ...summary.overdueLoans.map(
        (l) =>
          `${esc(l.loan_code)},${esc(l.reader_name)},${esc(l.reader_code)},${esc(l.book_title)},${esc(l.due_date)}`
      ),
    ];

    return `\uFEFF${lines.join('\r\n')}`;
  }
}
