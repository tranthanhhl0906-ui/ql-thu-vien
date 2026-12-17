import { describe, expect, it } from 'vitest';
import {
  canBorrowBook,
  canRenewLoan,
  canReserveBook,
  computeInitialDueDate,
  computeNewDueDate,
} from '../../src/server/domain/loanPolicy.js';

describe('loanPolicy - Quy tắc nghiệp vụ mượn / gia hạn / đặt trước', () => {
  describe('canBorrowBook', () => {
    const validBase = {
      readerStatus: 'ACTIVE' as const,
      activeLoansCount: 2,
      unpaidFinesCount: 0,
      overdueLoansCount: 0,
      copyStatus: 'AVAILABLE' as const,
    };

    it('cho phép mượn khi thỏa mọi điều kiện', () => {
      expect(canBorrowBook(validBase)).toEqual({ allowed: true });
    });

    it('cho phép mượn khi đang giữ chỗ đúng cho bạn đọc này', () => {
      expect(
        canBorrowBook({ ...validBase, copyStatus: 'RESERVED', reservedForReader: true })
      ).toEqual({ allowed: true });
    });

    it('từ chối khi tài khoản bị khóa', () => {
      const res = canBorrowBook({ ...validBase, readerStatus: 'LOCKED' });
      expect(res.allowed).toBe(false);
    });

    it('từ chối khi còn phí phạt chưa đóng', () => {
      const res = canBorrowBook({ ...validBase, unpaidFinesCount: 1 });
      expect(res.allowed).toBe(false);
    });

    it('từ chối khi có sách quá hạn chưa trả', () => {
      const res = canBorrowBook({ ...validBase, overdueLoansCount: 1 });
      expect(res.allowed).toBe(false);
    });

    it('giá trị biên: đang mượn 4 cuốn -> cho mượn; 5 cuốn -> chặn', () => {
      expect(canBorrowBook({ ...validBase, activeLoansCount: 4 }).allowed).toBe(true);
      expect(canBorrowBook({ ...validBase, activeLoansCount: 5 }).allowed).toBe(false);
    });

    it('từ chối khi bản sao đang RESERVED cho người khác hoặc BORROWED', () => {
      expect(
        canBorrowBook({ ...validBase, copyStatus: 'RESERVED', reservedForReader: false }).allowed
      ).toBe(false);
      expect(canBorrowBook({ ...validBase, copyStatus: 'BORROWED' }).allowed).toBe(false);
    });
  });

  describe('canRenewLoan', () => {
    const validRenew = {
      loanStatus: 'ACTIVE' as const,
      renewCount: 1,
      dueDate: '2026-06-20',
      today: '2026-06-20',
      hasPendingReservation: false,
    };

    it('cho phép gia hạn đúng ngày hạn trả khi renewCount = 1 và không có đặt trước', () => {
      expect(canRenewLoan(validRenew)).toEqual({ allowed: true });
    });

    it('chặn gia hạn khi đã đủ 2 lần (giá trị biên renewCount = 2)', () => {
      const res = canRenewLoan({ ...validRenew, renewCount: 2 });
      expect(res.allowed).toBe(false);
    });

    it('chặn gia hạn khi đã quá hạn 1 ngày', () => {
      const res = canRenewLoan({ ...validRenew, today: '2026-06-21' });
      expect(res.allowed).toBe(false);
    });

    it('chặn gia hạn khi có bạn đọc khác đang đặt trước', () => {
      const res = canRenewLoan({ ...validRenew, hasPendingReservation: true });
      expect(res.allowed).toBe(false);
    });

    it('chặn gia hạn khi phiếu đã trả hoặc trạng thái OVERDUE', () => {
      expect(canRenewLoan({ ...validRenew, loanStatus: 'RETURNED' }).allowed).toBe(false);
      expect(canRenewLoan({ ...validRenew, loanStatus: 'OVERDUE' }).allowed).toBe(false);
    });
  });

  describe('canReserveBook & date helpers', () => {
    it('chỉ cho đặt trước khi availableCopiesCount = 0 và dưới 3 lượt đặt trước', () => {
      expect(
        canReserveBook({
          availableCopiesCount: 0,
          activeReservationsCount: 2,
          alreadyBorrowedByReader: false,
          alreadyReservedByReader: false,
        })
      ).toEqual({ allowed: true });

      expect(
        canReserveBook({
          availableCopiesCount: 1,
          activeReservationsCount: 0,
          alreadyBorrowedByReader: false,
          alreadyReservedByReader: false,
        }).allowed
      ).toBe(false);

      expect(
        canReserveBook({
          availableCopiesCount: 0,
          activeReservationsCount: 3,
          alreadyBorrowedByReader: false,
          alreadyReservedByReader: false,
        }).allowed
      ).toBe(false);
    });

    it('tính ngày hạn trả ban đầu (+14 ngày) và gia hạn (+7 ngày)', () => {
      expect(computeInitialDueDate('2026-06-01')).toBe('2026-06-15');
      expect(computeNewDueDate('2026-06-15')).toBe('2026-06-22');
    });
  });
});
