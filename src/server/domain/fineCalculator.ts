export interface FineCalculationResult {
  daysLate: number;
  amount: number;
  effectiveDueDate: string;
  breakdown: string;
}

export function calculateLateFine(
  _dueDate: string,
  _returnDate: string,
  _holidays: readonly string[] = []
): FineCalculationResult {
  // TDD Red stub: chưa cài đặt nghiệp vụ tính phí phạt
  return {
    daysLate: 0,
    amount: 0,
    effectiveDueDate: _dueDate,
    breakdown: 'Chưa cài đặt',
  };
}
