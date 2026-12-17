export type UserRole = 'READER' | 'LIBRARIAN' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'LOCKED';

export interface User {
  id: number;
  member_code: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  status: UserStatus;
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
  total_copies: number;
  available_copies: number;
}

export interface BookCopy {
  id: number;
  book_id: number;
  barcode: string;
  condition: 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED' | 'LOST';
  status: 'AVAILABLE' | 'BORROWED' | 'RESERVED' | 'LOST';
  acquired_at: string;
  book_title?: string;
}

export interface Loan {
  id: number;
  loan_code: string;
  reader_id: number;
  copy_id: number;
  librarian_id: number;
  borrowed_at: string;
  due_date: string;
  returned_at: string | null;
  renew_count: number;
  status: 'ACTIVE' | 'RETURNED' | 'OVERDUE';
  note: string;
  reader_name?: string;
  reader_code?: string;
  book_id?: number;
  book_title?: string;
  barcode?: string;
}

export interface ReturnPreview {
  loan: Loan;
  returnDate: string;
  effectiveDueDate: string;
  daysLate: number;
  lateFineAmount: number;
  breakdown: string;
  hasPendingReservation: boolean;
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
