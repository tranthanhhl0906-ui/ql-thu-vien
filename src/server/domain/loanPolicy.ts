import { diffCalendarDays } from './fineCalculator.js';

export const LOAN_POLICY = {
  MAX_ACTIVE_LOANS: 5,
  MAX_RENEW_COUNT: 2,
  MAX_ACTIVE_RESERVATIONS: 3,
  DEFAULT_LOAN_DAYS: 14,
  RENEW_EXTRA_DAYS: 7,
  RESERVATION_HOLD_DAYS: 3,
  RESERVATION_REQUEST_VALID_DAYS: 30,
  /** Số ngày tối đa một yêu cầu mượn online được chờ thủ thư duyệt trước khi tự động hủy. */
  LOAN_REQUEST_VALID_DAYS: 3,
} as const;

export interface PolicyDecision {
  allowed: boolean;
  reason?: string;
}

export interface CanBorrowInput {
  readerStatus: 'ACTIVE' | 'LOCKED';
  activeLoansCount: number;
  unpaidFinesCount: number;
  overdueLoansCount: number;
  copyStatus: 'AVAILABLE' | 'BORROWED' | 'RESERVED' | 'LOST' | 'DISPOSED';
  copyCondition?: 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';
  reservedForReader?: boolean;
  cardExpiresAt?: string;
  today?: string;
  maxActiveLoans?: number;
}

export interface CanRenewInput {
  loanStatus: 'REQUESTED' | 'ACTIVE' | 'RETURNED' | 'REJECTED';
  renewCount: number;
  dueDate: string;
  today: string;
  hasPendingReservation: boolean;
  maxRenewCount?: number;
}

export interface CanReserveInput {
  availableCopiesCount: number;
  activeReservationsCount: number;
  alreadyBorrowedByReader: boolean;
  alreadyReservedByReader: boolean;
}

/**
 * Cộng số ngày theo lịch vào chuỗi ISO YYYY-MM-DD.
 */
export function addDaysIso(isoDate: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    throw new Error(`Ngày không hợp lệ: ${isoDate}`);
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeInitialDueDate(
  borrowDate: string,
  loanDays: number = LOAN_POLICY.DEFAULT_LOAN_DAYS
): string {
  return addDaysIso(borrowDate, loanDays);
}

export function computeNewDueDate(
  currentDueDate: string,
  extraDays: number = LOAN_POLICY.RENEW_EXTRA_DAYS
): string {
  return addDaysIso(currentDueDate, extraDays);
}

/**
 * Kiểm tra điều kiện lập phiếu mượn sách.
 */
export function canBorrowBook(input: CanBorrowInput): PolicyDecision {
  if (input.readerStatus !== 'ACTIVE') {
    return { allowed: false, reason: 'Tài khoản bạn đọc đang bị khóa.' };
  }
  if (input.cardExpiresAt && input.today && input.cardExpiresAt < input.today) {
    return { allowed: false, reason: 'Thẻ bạn đọc đã hết hạn sử dụng, vui lòng gia hạn thẻ.' };
  }
  if (input.unpaidFinesCount > 0) {
    return { allowed: false, reason: 'Bạn đọc còn phí phạt chưa thanh toán.' };
  }
  if (input.overdueLoansCount > 0) {
    return { allowed: false, reason: 'Bạn đọc đang có sách quá hạn chưa trả.' };
  }
  const maxLoans = input.maxActiveLoans ?? LOAN_POLICY.MAX_ACTIVE_LOANS;
  if (input.activeLoansCount >= maxLoans) {
    return {
      allowed: false,
      reason: `Bạn đọc đã mượn tối đa ${maxLoans} cuốn cùng lúc.`,
    };
  }
  if (input.copyStatus === 'DISPOSED') {
    return { allowed: false, reason: 'Bản sao đã thanh lý, không thể cho mượn.' };
  }
  if (input.copyCondition === 'DAMAGED') {
    return {
      allowed: false,
      reason: 'Bản sao đang hư hỏng (DAMAGED), cần sửa chữa hoặc thanh lý trước khi cho mượn.',
    };
  }
  if (input.copyStatus === 'RESERVED' && !input.reservedForReader) {
    return { allowed: false, reason: 'Bản sao này đang được giữ chỗ cho bạn đọc khác.' };
  }
  if (input.copyStatus !== 'AVAILABLE' && input.copyStatus !== 'RESERVED') {
    return { allowed: false, reason: 'Bản sao sách hiện không sẵn sàng để mượn.' };
  }
  return { allowed: true };
}

/**
 * Kiểm tra điều kiện gia hạn phiếu mượn trực tuyến.
 */
export function canRenewLoan(input: CanRenewInput): PolicyDecision {
  if (input.loanStatus !== 'ACTIVE') {
    return { allowed: false, reason: 'Chỉ phiếu mượn đang hoạt động mới được gia hạn.' };
  }
  if (diffCalendarDays(input.dueDate, input.today) > 0) {
    return { allowed: false, reason: 'Phiếu mượn đã quá hạn, vui lòng trả sách tại quầy.' };
  }
  const maxRenew = input.maxRenewCount ?? LOAN_POLICY.MAX_RENEW_COUNT;
  if (input.renewCount >= maxRenew) {
    return {
      allowed: false,
      reason: `Đã đạt giới hạn gia hạn tối đa ${maxRenew} lần.`,
    };
  }
  if (input.hasPendingReservation) {
    return {
      allowed: false,
      reason: 'Không thể gia hạn vì đầu sách này đang có bạn đọc khác đặt trước.',
    };
  }
  return { allowed: true };
}

/**
 * Kiểm tra điều kiện đặt trước đầu sách.
 */
export function canReserveBook(input: CanReserveInput): PolicyDecision {
  if (input.availableCopiesCount > 0) {
    return {
      allowed: false,
      reason: 'Đầu sách hiện vẫn còn bản sao sẵn sàng trên kệ, không cần đặt trước.',
    };
  }
  if (input.alreadyBorrowedByReader) {
    return { allowed: false, reason: 'Bạn đang mượn một bản sao của đầu sách này.' };
  }
  if (input.alreadyReservedByReader) {
    return { allowed: false, reason: 'Bạn đã có yêu cầu đặt trước đầu sách này.' };
  }
  if (input.activeReservationsCount >= LOAN_POLICY.MAX_ACTIVE_RESERVATIONS) {
    return {
      allowed: false,
      reason: `Bạn đã đạt giới hạn tối đa ${LOAN_POLICY.MAX_ACTIVE_RESERVATIONS} lượt đặt trước.`,
    };
  }
  return { allowed: true };
}
