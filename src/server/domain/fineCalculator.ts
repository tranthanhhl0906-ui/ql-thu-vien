export interface FineCalculationResult {
  daysLate: number;
  amount: number;
  effectiveDueDate: string;
  breakdown: string;
}

function parseIsoDateStrict(dateStr: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error(`Ngày không hợp lệ (định dạng phải là YYYY-MM-DD): ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`Ngày không tồn tại trên lịch: ${dateStr}`);
  }
  return dt;
}

function formatUtcDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateLateFine(
  dueDate: string,
  returnDate: string,
  holidays: readonly string[] = []
): FineCalculationResult {
  const due = parseIsoDateStrict(dueDate);
  const ret = parseIsoDateStrict(returnDate);
  const fixedHolidays = new Set(['01-01', '04-30', '05-01', '09-02']);
  const customHolidays = new Set(holidays);

  const effective = new Date(due.getTime());
  while (true) {
    const iso = formatUtcDate(effective);
    const mmdd = iso.slice(5);
    const isSunday = effective.getUTCDay() === 0;
    if (isSunday || fixedHolidays.has(mmdd) || customHolidays.has(iso)) {
      effective.setUTCDate(effective.getUTCDate() + 1);
    } else {
      break;
    }
  }

  const effectiveDueDate = formatUtcDate(effective);
  const diffDays = Math.round((ret.getTime() - effective.getTime()) / 86_400_000);
  if (diffDays <= 0) {
    return {
      daysLate: 0,
      amount: 0,
      effectiveDueDate,
      breakdown: 'Trả đúng hạn / trước hạn',
    };
  }

  let rawAmount = 0;
  const parts: string[] = [];
  const tier1Days = Math.min(diffDays, 7);
  if (tier1Days > 0) {
    rawAmount += tier1Days * 5_000;
    parts.push(`${tier1Days} ngày đầu x 5.000đ`);
  }
  const tier2Days = Math.max(0, Math.min(diffDays, 14) - 7);
  if (tier2Days > 0) {
    rawAmount += tier2Days * 10_000;
    parts.push(`${tier2Days} ngày tiếp x 10.000đ`);
  }
  const tier3Days = Math.max(0, diffDays - 14);
  if (tier3Days > 0) {
    rawAmount += tier3Days * 15_000;
    parts.push(`${tier3Days} ngày sau x 15.000đ`);
  }

  const amount = Math.min(rawAmount, 200_000);
  const breakdown =
    rawAmount > 200_000
      ? `${parts.join(' + ')} = ${rawAmount.toLocaleString('vi-VN')}đ (áp trần tối đa 200.000đ)`
      : parts.join(' + ');

  return {
    daysLate: diffDays,
    amount,
    effectiveDueDate,
    breakdown,
  };
}
