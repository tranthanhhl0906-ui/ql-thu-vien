import { describe, expect, it } from 'vitest';
import { calculateLateFine } from '../../src/server/domain/fineCalculator.js';

describe('calculateLateFine - Phân lớp tương đương & Giá trị biên (TDD)', () => {
  // Không truyền ngày lễ phụ ngoài các ngày lễ cố định VN + Chủ nhật
  it('trả sách trước hạn (ngày làm việc) -> 0 ngày trễ, 0đ', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-08');
    expect(res.daysLate).toBe(0);
    expect(res.amount).toBe(0);
    expect(res.effectiveDueDate).toBe('2026-06-10');
  });

  it('trả sách đúng hạn -> 0 ngày trễ, 0đ', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-10');
    expect(res.daysLate).toBe(0);
    expect(res.amount).toBe(0);
  });

  it('giá trị biên bậc 1: trễ 1 ngày -> 5,000đ', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-11');
    expect(res.daysLate).toBe(1);
    expect(res.amount).toBe(5_000);
  });

  it('giá trị biên bậc 1: trễ 7 ngày -> 35,000đ', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-17');
    expect(res.daysLate).toBe(7);
    expect(res.amount).toBe(35_000);
  });

  it('giá trị biên bậc 2: trễ 8 ngày -> 45,000đ (35,000 + 10,000)', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-18');
    expect(res.daysLate).toBe(8);
    expect(res.amount).toBe(45_000);
  });

  it('giá trị biên bậc 2: trễ 14 ngày -> 105,000đ (35,000 + 70,000)', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-24');
    expect(res.daysLate).toBe(14);
    expect(res.amount).toBe(105_000);
  });

  it('giá trị biên bậc 3: trễ 15 ngày -> 120,000đ (105,000 + 15,000)', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-25');
    expect(res.daysLate).toBe(15);
    expect(res.amount).toBe(120_000);
  });

  it('giá trị biên bậc 3: trễ 20 ngày -> 195,000đ (105,000 + 90,000)', () => {
    const res = calculateLateFine('2026-06-10', '2026-06-30');
    expect(res.daysLate).toBe(20);
    expect(res.amount).toBe(195_000);
  });

  it('vượt trần phạt: trễ 21 ngày -> bị chặn ở mức tối đa 200,000đ', () => {
    const res = calculateLateFine('2026-06-10', '2026-07-01');
    expect(res.daysLate).toBe(21);
    expect(res.amount).toBe(200_000);
  });

  it('vượt trần phạt: trễ 60 ngày -> vẫn tối đa 200,000đ', () => {
    const res = calculateLateFine('2026-06-10', '2026-08-09');
    expect(res.daysLate).toBe(60);
    expect(res.amount).toBe(200_000);
  });

  it('quy tắc ngày lễ VN (02-09): hạn rơi vào Quốc khánh 2026-09-02 (Thứ 4), trả 2026-09-03 -> 0đ', () => {
    const res = calculateLateFine('2026-09-02', '2026-09-03');
    expect(res.effectiveDueDate).toBe('2026-09-03');
    expect(res.daysLate).toBe(0);
    expect(res.amount).toBe(0);
  });

  it('quy tắc Chủ nhật: hạn rơi vào Chủ nhật 2026-06-14, tịnh tiến sang Thứ Hai 2026-06-15 -> trả 15/6 là 0đ', () => {
    const res = calculateLateFine('2026-06-14', '2026-06-15');
    expect(res.effectiveDueDate).toBe('2026-06-15');
    expect(res.daysLate).toBe(0);
    expect(res.amount).toBe(0);
  });

  it('ngày lễ tùy chỉnh rơi vào Chủ nhật -> tịnh tiến qua cả ngày lễ và Chủ nhật', () => {
    // 2026-05-01 là Thứ 6 (Lễ 1/5), giả sử 2026-05-02 là ngày nghỉ bù
    const res = calculateLateFine('2026-05-01', '2026-05-04', ['2026-05-02']);
    // 05-01 (lễ) -> 05-02 (nghỉ bù) -> 05-03 (Chủ nhật) -> 05-04 (Thứ 2)
    expect(res.effectiveDueDate).toBe('2026-05-04');
    expect(res.daysLate).toBe(0);
    expect(res.amount).toBe(0);
  });

  it('ngày không hợp lệ -> ném Error', () => {
    expect(() => calculateLateFine('invalid-date', '2026-06-10')).toThrow();
    expect(() => calculateLateFine('2026-06-10', '2026-02-30')).toThrow();
  });
});
