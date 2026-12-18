import { describe, expect, it, vi } from 'vitest';
import { formatBarcode, formatLoanCode, formatReaderCode } from '../../src/server/domain/codeFormat.js';
import { getTodayIso } from '../../src/server/domain/dateUtils.js';
import { AppError } from '../../src/server/domain/errors.js';

describe('codeFormat, dateUtils & AppError - Domain Utilities', () => {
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

  it('formatReaderCode tạo định dạng mã bạn đọc tự đăng ký BD-NNNN', () => {
    expect(formatReaderCode(1)).toBe('BD-0001');
    expect(formatReaderCode(42)).toBe('BD-0042');
    expect(formatReaderCode(1000)).toBe('BD-1000');
  });

  it('getTodayIso trả về ngày hiện tại đúng định dạng YYYY-MM-DD', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-04-09T08:30:00'));
      expect(getTodayIso()).toBe('2026-04-09');
    } finally {
      vi.useRealTimers();
    }
  });

  it('AppError lưu statusCode mặc định 400 hoặc mã tùy chỉnh', () => {
    const defaultErr = new AppError('Dữ liệu không hợp lệ');
    expect(defaultErr).toBeInstanceOf(Error);
    expect(defaultErr.name).toBe('AppError');
    expect(defaultErr.statusCode).toBe(400);

    const conflictErr = new AppError('Trùng mã thẻ', 409);
    expect(conflictErr.statusCode).toBe(409);
    expect(conflictErr.message).toBe('Trùng mã thẻ');
  });
});
