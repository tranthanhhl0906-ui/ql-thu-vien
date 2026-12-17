import { describe, expect, it } from 'vitest';
import { formatBarcode, formatLoanCode } from '../../src/server/domain/codeFormat.js';

describe('codeFormat - Sinh mã phiếu mượn và mã vạch chuẩn tuần tự', () => {
  it('formatLoanCode tạo định dạng PM-YYYY-NNNN', () => {
    expect(formatLoanCode('2026', 1)).toBe('PM-2026-0001');
    expect(formatLoanCode('2026', 6)).toBe('PM-2026-0006');
    expect(formatLoanCode('2026', 1234)).toBe('PM-2026-1234');
  });

  it('formatBarcode tạo định dạng TLU-BK-NNN', () => {
    expect(formatBarcode(1)).toBe('TLU-BK-001');
    expect(formatBarcode(25)).toBe('TLU-BK-025');
    expect(formatBarcode(105)).toBe('TLU-BK-105');
  });
});
