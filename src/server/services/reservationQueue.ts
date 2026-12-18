import { addDaysIso, LOAN_POLICY } from '../domain/loanPolicy.js';
import {
  CopyCondition,
  IBookRepository,
  IReservationRepository,
} from '../repositories/interfaces.js';

/**
 * Chuyển bản sao đang được trả/giải phóng cho bạn đọc kế tiếp trong hàng đợi (PENDING -> READY),
 * hoặc đưa bản sao về trạng thái AVAILABLE nếu không còn ai đặt trước.
 */
export function releaseOrPromoteCopy(
  deps: { bookRepo: IBookRepository; reservationRepo: IReservationRepository },
  copyId: number,
  bookId: number,
  today: string,
  condition?: CopyCondition,
  holdDays: number = LOAN_POLICY.RESERVATION_HOLD_DAYS
): number | null {
  // Bản sao hư hỏng không được giao cho người đặt trước: giữ trên kệ chờ sửa chữa/thanh lý
  // (bản sao DAMAGED không được tính là khả dụng và không thể cho mượn).
  const effectiveCondition = condition ?? deps.bookRepo.findCopyById(copyId)?.condition;
  if (effectiveCondition === 'DAMAGED') {
    deps.bookRepo.updateCopyStatus(copyId, 'AVAILABLE', condition);
    return null;
  }

  const nextReservation = deps.reservationRepo.findOldestPendingByBook(bookId);
  if (nextReservation) {
    deps.bookRepo.updateCopyStatus(copyId, 'RESERVED', condition);
    deps.reservationRepo.markReady(
      nextReservation.id,
      copyId,
      addDaysIso(today, holdDays)
    );
    return nextReservation.id;
  }

  deps.bookRepo.updateCopyStatus(copyId, 'AVAILABLE', condition);
  return null;
}
