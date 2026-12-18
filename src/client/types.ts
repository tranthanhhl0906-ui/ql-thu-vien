export type UserRole = 'READER' | 'LIBRARIAN' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'LOCKED';

export type Permission =
  | 'BOOK_READ'
  | 'BOOK_CREATE'
  | 'BOOK_UPDATE'
  | 'BOOK_DELETE'
  | 'BOOK_COPY_MANAGE'
  | 'CATEGORY_CREATE'
  | 'LOAN_VIEW_OWN'
  | 'LOAN_VIEW_ALL'
  | 'LOAN_ISSUE'
  | 'LOAN_RETURN'
  | 'LOAN_RENEW_OWN'
  | 'LOAN_RENEW_ANY'
  | 'LOAN_REQUEST_ONLINE'
  | 'RESERVATION_CREATE'
  | 'RESERVATION_VIEW_OWN'
  | 'RESERVATION_VIEW_ALL'
  | 'RESERVATION_CANCEL_ANY'
  | 'FINE_VIEW_OWN'
  | 'FINE_VIEW_ALL'
  | 'FINE_COLLECT'
  | 'FINE_WAIVE'
  | 'DASHBOARD_VIEW'
  | 'REPORT_EXPORT'
  | 'USER_VIEW_LIST'
  | 'READER_CARD_MANAGE'
  | 'USER_CREATE'
  | 'USER_UPDATE'
  | 'USER_CHANGE_ROLE'
  | 'USER_LOCK_UNLOCK'
  | 'USER_RESET_PASSWORD'
  | 'SYSTEM_SETTINGS_MANAGE'
  | 'SYSTEM_BACKUP';

export interface PermissionCatalogItem {
  code: Permission;
  group: string;
  label: string;
  description: string;
}

export interface PermissionsResponse {
  role: UserRole;
  permissions: Permission[];
  catalog: PermissionCatalogItem[];
  matrix: Record<UserRole, Permission[]>;
}

export interface User {
  id: number;
  username: string;
  member_code: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  status: UserStatus;
  card_expires_at?: string;
  created_at: string;
}

export interface Category {
  id: number;
  code: string;
  name: string;
  description: string;
}

export interface Book {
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
  cover_url?: string;
  cover_price?: number;
  total_copies: number;
  available_copies: number;
}

export interface BookCopy {
  id: number;
  book_id: number;
  barcode: string;
  condition: 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';
  status: 'AVAILABLE' | 'BORROWED' | 'RESERVED' | 'LOST' | 'DISPOSED';
  acquired_at: string;
  book_title?: string;
}

export interface Loan {
  id: number;
  loan_code: string;
  reader_id: number;
  copy_id: number;
  librarian_id: number | null;
  borrowed_at: string;
  due_date: string;
  returned_at: string | null;
  renew_count: number;
  status: 'REQUESTED' | 'ACTIVE' | 'RETURNED' | 'REJECTED';
  note: string;
  reader_name?: string;
  reader_code?: string;
  book_id?: number;
  book_title?: string;
  barcode?: string;
  cover_price?: number;
}

export interface ReturnPreview {
  loan: Loan;
  returnDate: string;
  effectiveDueDate: string;
  daysLate: number;
  lateFineAmount: number;
  breakdown: string;
  hasPendingReservation: boolean;
  coverPrice?: number;
  lostCompensationAmount?: number;
}

export interface SystemPolicySettings {
  max_active_loans: number;
  default_loan_days: number;
  renew_extra_days: number;
  max_renew_count: number;
  reservation_hold_days: number;
  fine_tier1_rate: number;
  fine_tier2_rate: number;
  fine_tier3_rate: number;
  max_fine_cap: number;
  lost_compensation_pct: number;
}

export interface Reservation {
  id: number;
  reader_id: number;
  book_id: number;
  held_copy_id: number | null;
  reserved_at: string;
  expires_at: string;
  status: 'PENDING' | 'READY' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';
  reader_name?: string;
  reader_code?: string;
  book_title?: string;
  isbn?: string;
  held_barcode?: string | null;
  queue_position?: number | null;
}

export interface NotificationItem {
  id: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message: string;
  targetTab: 'books' | 'loans' | 'reservations' | 'fines' | 'users';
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

export interface NotificationsResponse {
  notifications: NotificationItem[];
  readerSummary: ReaderBorrowingSummary | null;
}

export interface PublicHighlightsResponse {
  stats: {
    totalTitles: number;
    totalCopies: number;
    availableCopies: number;
    totalCategories: number;
  };
  topBooks: Array<{ book_id: number; title: string; author: string; borrow_count: number }>;
  rules: {
    default_loan_days: number;
    max_active_loans: number;
    renew_extra_days: number;
    max_renew_count: number;
    reservation_hold_days: number;
  };
}

export interface Fine {
  id: number;
  loan_id: number;
  reader_id: number;
  days_late: number;
  amount: number;
  reason: string;
  status: 'UNPAID' | 'PAID' | 'WAIVED';
  created_at: string;
  paid_at: string | null;
  loan_code?: string;
  reader_name?: string;
  reader_code?: string;
  book_title?: string;
}

export interface ReportSummary {
  kpis: {
    totalTitles: number;
    totalCopies: number;
    availableCopies: number;
    activeLoansCount: number;
    overdueLoansCount: number;
    pendingReservationsCount: number;
    unpaidFinesTotal: number;
    paidFinesTotal: number;
  };
  categoryStats: Array<{
    id: number;
    name: string;
    bookCount: number;
    copyCount: number;
  }>;
  overdueLoans: Loan[];
  topBooks: Array<{ book_id: number; title: string; author: string; borrow_count: number }>;
  recentAudits: Array<{
    id: number;
    action: string;
    detail: string;
    actor_name?: string;
    created_at: string;
  }>;
}
