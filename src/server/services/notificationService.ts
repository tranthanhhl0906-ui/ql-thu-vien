import { getTodayIso } from '../domain/dateUtils.js';
import { diffCalendarDays } from '../domain/fineCalculator.js';
import { canBorrowBook } from '../domain/loanPolicy.js';
import {
  IFineRepository,
  ILoanRepository,
  IReservationRepository,
  IUserRepository,
  UserRole,
} from '../repositories/interfaces.js';
import { SettingsService } from './settingsService.js';

export type NotificationSeverity = 'info' | 'warning' | 'danger' | 'success';
export type NotificationTargetTab = 'books' | 'loans' | 'reservations' | 'fines' | 'users';

export interface NotificationItem {
  id: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  targetTab: NotificationTargetTab;
}

export interface ReaderBorrowingSummary {
  eligible: boolean;
  blockReasons: string[];
  activeLoansCount: number;
  requestedLoansCount: number;
  maxActiveLoans: number;
  unpaidFinesTotal: number;
  overdueLoansCount: number;
  readyReservationsCount: number;
  cardExpiresAt: string | null;
  cardExpired: boolean;
}

export interface NotificationsResult {
  notifications: NotificationItem[];
  readerSummary: ReaderBorrowingSummary | null;
}

export class NotificationService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly loanRepo: ILoanRepository,
    private readonly reservationRepo: IReservationRepository,
    private readonly fineRepo: IFineRepository,
    private readonly settingsService: SettingsService
  ) {}

  getForUser(
    userId: number,
    role: UserRole,
    today: string = getTodayIso()
  ): NotificationsResult {
    const policy = this.settingsService.getPolicySettings();
    const notifications: NotificationItem[] = [];

    if (role === 'READER') {
      const user = this.userRepo.findById(userId);
      const loans = this.loanRepo.listLoans({ readerId: userId });
      const activeLoans = loans.filter((l) => l.status === 'ACTIVE');
      const requestedLoans = loans.filter((l) => l.status === 'REQUESTED');
      const overdueLoans = activeLoans.filter((l) => l.due_date < today);
      const dueSoonLoans = activeLoans.filter((l) => {
        if (l.due_date < today) return false;
        const left = diffCalendarDays(today, l.due_date);
        return left >= 0 && left <= 2;
      });

      const reservations = this.reservationRepo.listReservations({ readerId: userId });
      const readyReservations = reservations.filter((r) => r.status === 'READY');

      const unpaidFines = this.fineRepo.listFines({ readerId: userId, status: 'UNPAID' });
      const unpaidFinesTotal = unpaidFines.reduce((sum, f) => sum + f.amount, 0);
      const cardExpiresAt = user?.card_expires_at ?? null;
      const cardExpired = Boolean(cardExpiresAt && cardExpiresAt < today);

      const blockReasons: string[] = [];
      const checkStatus = canBorrowBook({
        readerStatus: user?.status ?? 'ACTIVE',
        activeLoansCount: activeLoans.length + requestedLoans.length,
        unpaidFinesCount: unpaidFines.length,
        overdueLoansCount: overdueLoans.length,
        copyStatus: 'AVAILABLE',
        cardExpiresAt: cardExpiresAt ?? undefined,
        today,
        maxActiveLoans: policy.max_active_loans,
      });
      if (!checkStatus.allowed && checkStatus.reason) {
        blockReasons.push(checkStatus.reason);
      }
      if (overdueLoans.length > 0 && !blockReasons.some((r) => r.includes('quá hạn'))) {
        blockReasons.push(`Có ${overdueLoans.length} phiếu đang quá hạn chưa trả.`);
      }
      if (unpaidFines.length > 0 && !blockReasons.some((r) => r.includes('phí phạt'))) {
        blockReasons.push(`Còn ${unpaidFinesTotal.toLocaleString('vi-VN')}đ phí phạt chưa đóng.`);
      }
      if (cardExpired && !blockReasons.some((r) => r.includes('hết hạn'))) {
        blockReasons.push('Thẻ thư viện đã hết hạn, vui lòng gia hạn.');
      }

      for (const r of readyReservations) {
        notifications.push({
          id: `resv-ready-${r.id}`,
          severity: 'success',
          title: 'Sách đặt trước đã sẵn sàng nhận tại quầy!',
          message: `"${r.book_title}" (${r.held_barcode ?? `Copy #${r.held_copy_id}`}) đang được giữ đến ${r.expires_at}.`,
          targetTab: 'reservations',
        });
      }

      if (overdueLoans.length > 0) {
        notifications.push({
          id: 'reader-overdue',
          severity: 'danger',
          title: `Có ${overdueLoans.length} phiếu mượn đã quá hạn!`,
          message: `Phiếu ${overdueLoans.map((l) => l.loan_code).join(', ')} cần trả sớm để tránh cộng dồn phí phạt.`,
          targetTab: 'loans',
        });
      }

      if (dueSoonLoans.length > 0) {
        notifications.push({
          id: 'reader-duesoon',
          severity: 'warning',
          title: `${dueSoonLoans.length} sách sắp đến hạn trả`,
          message: `Phiếu ${dueSoonLoans.map((l) => `${l.loan_code} (${l.due_date})`).join(', ')} sắp hết hạn.`,
          targetTab: 'loans',
        });
      }

      if (unpaidFines.length > 0) {
        notifications.push({
          id: 'reader-unpaid-fines',
          severity: 'danger',
          title: `Còn ${unpaidFinesTotal.toLocaleString('vi-VN')}đ phí phạt chưa thanh toán`,
          message: 'Tài khoản tạm khóa quyền mượn mới cho tới khi hoàn tất phí phạt tại quầy.',
          targetTab: 'fines',
        });
      }

      if (requestedLoans.length > 0) {
        notifications.push({
          id: 'reader-requested',
          severity: 'info',
          title: `${requestedLoans.length} yêu cầu mượn đang chờ thủ thư duyệt`,
          message: `Mã yêu cầu: ${requestedLoans.map((l) => l.loan_code).join(', ')}.`,
          targetTab: 'loans',
        });
      }

      if (cardExpiresAt) {
        const daysToExpire = diffCalendarDays(today, cardExpiresAt);
        if (cardExpired) {
          notifications.push({
            id: 'reader-card-expired',
            severity: 'danger',
            title: 'Thẻ độc giả đã hết hạn sử dụng',
            message: `Thẻ hết hạn ngày ${cardExpiresAt}. Liên hệ thủ thư để gia hạn thẻ.`,
            targetTab: 'books',
          });
        } else if (daysToExpire <= 14) {
          notifications.push({
            id: 'reader-card-expiring',
            severity: 'warning',
            title: 'Thẻ độc giả sắp hết hạn',
            message: `Thẻ sẽ hết hạn sau ${daysToExpire} ngày (${cardExpiresAt}).`,
            targetTab: 'books',
          });
        }
      }

      return {
        notifications,
        readerSummary: {
          eligible: blockReasons.length === 0,
          blockReasons,
          activeLoansCount: activeLoans.length,
          requestedLoansCount: requestedLoans.length,
          maxActiveLoans: policy.max_active_loans,
          unpaidFinesTotal,
          overdueLoansCount: overdueLoans.length,
          readyReservationsCount: readyReservations.length,
          cardExpiresAt,
          cardExpired,
        },
      };
    }

    // Thông báo điều hành cho LIBRARIAN & ADMIN
    const allLoans = this.loanRepo.listLoans();
    const pendingRequests = allLoans.filter((l) => l.status === 'REQUESTED');
    const overdueAll = allLoans.filter((l) => l.status === 'ACTIVE' && l.due_date < today);
    const readyAll = this.reservationRepo
      .listReservations()
      .filter((r) => r.status === 'READY');
    const unpaidAll = this.fineRepo.listFines({ status: 'UNPAID' });

    if (pendingRequests.length > 0) {
      notifications.push({
        id: 'staff-requests',
        severity: 'warning',
        title: `${pendingRequests.length} yêu cầu mượn online chờ duyệt`,
        message: 'Mở tab Mượn / Trả để duyệt hoặc từ chối phiếu yêu cầu của độc giả.',
        targetTab: 'loans',
      });
    }
    if (overdueAll.length > 0) {
      notifications.push({
        id: 'staff-overdue',
        severity: 'danger',
        title: `${overdueAll.length} phiếu mượn đang quá hạn`,
        message: 'Cần đôn đốc thu hồi sách quá hạn và cập nhật phí phạt.',
        targetTab: 'loans',
      });
    }
    if (readyAll.length > 0) {
      notifications.push({
        id: 'staff-ready',
        severity: 'success',
        title: `${readyAll.length} bản sao đang giữ chỗ READY tại quầy`,
        message: 'Sẵn sàng giao cho độc giả khi tới quầy nhận sách.',
        targetTab: 'reservations',
      });
    }
    if (unpaidAll.length > 0) {
      const total = unpaidAll.reduce((s, f) => s + f.amount, 0);
      notifications.push({
        id: 'staff-unpaid',
        severity: 'info',
        title: `${unpaidAll.length} khoản phạt chưa thu (${total.toLocaleString('vi-VN')}đ)`,
        message: 'Theo dõi và xử lý thu/miễn phí phạt tại mục Phí phạt.',
        targetTab: 'fines',
      });
    }

    return { notifications, readerSummary: null };
  }
}
