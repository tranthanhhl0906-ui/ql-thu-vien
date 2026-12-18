import { z } from 'zod';
import { isValidIsoDate } from '../domain/dateUtils.js';

/** Ngày dạng YYYY-MM-DD và phải tồn tại trên lịch. */
export const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoDate, 'Ngày không hợp lệ (định dạng YYYY-MM-DD và phải tồn tại trên lịch).');

export const loanStatusSchema = z.enum(['REQUESTED', 'ACTIVE', 'RETURNED', 'REJECTED']);
export const fineStatusSchema = z.enum(['UNPAID', 'PAID', 'WAIVED']);
export const userRoleSchema = z.enum(['READER', 'LIBRARIAN', 'ADMIN']);

/** Đọc tham số query tùy chọn và kiểm tra theo schema (rỗng/không có => undefined). */
export function parseOptionalQuery<T extends z.ZodTypeAny>(
  schema: T,
  raw: unknown
): z.infer<T> | undefined {
  if (raw === undefined || raw === '') return undefined;
  return schema.parse(raw);
}

/** Id trên đường dẫn phải là số nguyên dương. */
export const idParamSchema = z.coerce
  .number({ invalid_type_error: 'Mã định danh không hợp lệ.' })
  .int('Mã định danh không hợp lệ.')
  .positive('Mã định danh không hợp lệ.');
