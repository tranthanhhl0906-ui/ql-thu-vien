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
  condition?: CopyCondition
): number | null {
  const nextReservation = deps.reservationRepo.findOldestPendingByBook(bookId);
  if (nextReservation) {
    deps.bookRepo.updateCopyStatus(copyId, 'RESERVED', condition);
    deps.reservationRepo.markReady(
      nextReservation.id,
      copyId,
      addDaysIso(today, LOAN_POLICY.RESERVATION_HOLD_DAYS)
    );
    return nextReservation.id;
  }

  deps.bookRepo.updateCopyStatus(copyId, 'AVAILABLE', condition);
  return null;
}
