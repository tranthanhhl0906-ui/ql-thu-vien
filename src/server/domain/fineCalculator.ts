export interface FineCalculationResult {
  daysLate: number;
  amount: number;
  effectiveDueDate: string;
  breakdown: string;
}

/**
 * Chính sách tính phí phạt quá hạn (tách thành cấu hình tập trung).
 */
export const FINE_POLICY = {
  TIER1_DAYS: 7,
  TIER1_RATE: 5_000,
  TIER2_END_DAY: 14,
  TIER2_RATE: 10_000,
  TIER3_RATE: 15_000,
  MAX_FINE: 200_000,
  LOST_BOOK_DEFAULT_FINE: 150_000,
  VIETNAM_FIXED_HOLIDAYS: new Set<string>(['01-01', '04-30', '05-01', '09-02']),
} as const;

const MS_PER_DAY = 86_400_000;

function parseIsoDateStrict(dateStr: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error(`Ngày không hợp lệ (định dạng phải là YYYY-MM-DD): ${dateStr}`);
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    throw new Error(`Ngày không tồn tại trên lịch: ${dateStr}`);
  }
  return dt;
}

function formatUtcDate(dt: Date): string {
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Tịnh tiến ngày hạn trả nếu rơi vào Chủ nhật hoặc ngày lễ Việt Nam / ngày nghỉ bổ sung.
 */
export function adjustDueDateForHolidays(
  dueDate: string,
  holidays: readonly string[] = []
): string {
  const effective = parseIsoDateStrict(dueDate);
  const customHolidaySet = new Set(holidays);

  while (true) {
    const iso = formatUtcDate(effective);
    const monthDay = iso.slice(5);
    const isSunday = effective.getUTCDay() === 0;
    const isHoliday =
      FINE_POLICY.VIETNAM_FIXED_HOLIDAYS.has(monthDay) || customHolidaySet.has(iso);

    if (!isSunday && !isHoliday) {
      return iso;
    }
    effective.setUTCDate(effective.getUTCDate() + 1);
  }
}

/**
 * Tính số ngày chênh lệch theo lịch giữa hai mốc ISO YYYY-MM-DD (end - start).
 */
export function diffCalendarDays(startDate: string, endDate: string): number {
  const start = parseIsoDateStrict(startDate);
  const end = parseIsoDateStrict(endDate);
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

/**
 * Tính phí phạt quá hạn theo bậc lũy tiến (5k / 10k / 15k) và trần tối đa 200.000đ.
 */
export function calculateLateFine(
  dueDate: string,
  returnDate: string,
  holidays: readonly string[] = []
): FineCalculationResult {
  // Kiểm tra sớm định dạng returnDate ngay cả khi cần điều chỉnh dueDate
  parseIsoDateStrict(returnDate);
  const effectiveDueDate = adjustDueDateForHolidays(dueDate, holidays);
  const diffDays = diffCalendarDays(effectiveDueDate, returnDate);

  if (diffDays <= 0) {
    return {
      daysLate: 0,
      amount: 0,
      effectiveDueDate,
      breakdown: 'Trả đúng hạn / trước hạn',
    };
  }

  const tiers = [
    {
      days: Math.min(diffDays, FINE_POLICY.TIER1_DAYS),
      rate: FINE_POLICY.TIER1_RATE,
      label: 'ngày đầu',
    },
    {
      days: Math.max(0, Math.min(diffDays, FINE_POLICY.TIER2_END_DAY) - FINE_POLICY.TIER1_DAYS),
      rate: FINE_POLICY.TIER2_RATE,
      label: 'ngày tiếp',
    },
    {
      days: Math.max(0, diffDays - FINE_POLICY.TIER2_END_DAY),
      rate: FINE_POLICY.TIER3_RATE,
      label: 'ngày sau',
    },
  ];

  let rawAmount = 0;
  const parts: string[] = [];
  for (const tier of tiers) {
    if (tier.days > 0) {
      rawAmount += tier.days * tier.rate;
      parts.push(`${tier.days} ${tier.label} x ${tier.rate.toLocaleString('vi-VN')}đ`);
    }
  }

  const amount = Math.min(rawAmount, FINE_POLICY.MAX_FINE);
  const breakdown =
    rawAmount > FINE_POLICY.MAX_FINE
      ? `${parts.join(' + ')} = ${rawAmount.toLocaleString('vi-VN')}đ (áp trần tối đa ${FINE_POLICY.MAX_FINE.toLocaleString('vi-VN')}đ)`
      : parts.join(' + ');

  return {
    daysLate: diffDays,
    amount,
    effectiveDueDate,
    breakdown,
  };
}
