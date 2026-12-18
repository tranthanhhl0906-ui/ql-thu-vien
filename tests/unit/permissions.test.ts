import { describe, expect, it } from 'vitest';
import {
  getPermissionsForRole,
  getRolePermissionMatrix,
  hasPermission,
  PERMISSION_CATALOG,
} from '../../src/server/domain/permissions.js';

describe('Permissions Matrix — Phân quyền RBAC 3 vai trò', () => {
  it('READER chỉ có các quyền tra cứu và lưu thông cá nhân', () => {
    const readerPerms = getPermissionsForRole('READER');
    expect(readerPerms).toContain('BOOK_READ');
    expect(readerPerms).toContain('LOAN_RENEW_OWN');
    expect(readerPerms).toContain('RESERVATION_CREATE');
    expect(hasPermission('READER', 'DASHBOARD_VIEW')).toBe(false);
    expect(hasPermission('READER', 'BOOK_CREATE')).toBe(false);
    expect(hasPermission('READER', 'USER_CREATE')).toBe(false);
  });

  it('LIBRARIAN (Quản lý) có đầy đủ quyền vận hành kho & lưu thông, không có quyền Admin hệ thống', () => {
    expect(hasPermission('LIBRARIAN', 'BOOK_CREATE')).toBe(true);
    expect(hasPermission('LIBRARIAN', 'BOOK_COPY_MANAGE')).toBe(true);
    expect(hasPermission('LIBRARIAN', 'CATEGORY_CREATE')).toBe(true);
    expect(hasPermission('LIBRARIAN', 'LOAN_ISSUE')).toBe(true);
    expect(hasPermission('LIBRARIAN', 'LOAN_RETURN')).toBe(true);
    expect(hasPermission('LIBRARIAN', 'FINE_COLLECT')).toBe(true);
    expect(hasPermission('LIBRARIAN', 'DASHBOARD_VIEW')).toBe(true);
    expect(hasPermission('LIBRARIAN', 'USER_VIEW_LIST')).toBe(true);

    expect(hasPermission('LIBRARIAN', 'BOOK_DELETE')).toBe(false);
    expect(hasPermission('LIBRARIAN', 'USER_CREATE')).toBe(false);
    expect(hasPermission('LIBRARIAN', 'USER_CHANGE_ROLE')).toBe(false);
    expect(hasPermission('LIBRARIAN', 'USER_LOCK_UNLOCK')).toBe(false);
    expect(hasPermission('LIBRARIAN', 'USER_RESET_PASSWORD')).toBe(false);
  });

  it('ADMIN kế thừa toàn bộ quyền LIBRARIAN và giữ độc quyền quản trị tài khoản & xóa sách', () => {
    const matrix = getRolePermissionMatrix();
    for (const perm of matrix.LIBRARIAN) {
      expect(matrix.ADMIN).toContain(perm);
    }
    expect(matrix.ADMIN.length).toBe(PERMISSION_CATALOG.length);
    expect(hasPermission('ADMIN', 'USER_CHANGE_ROLE')).toBe(true);
    expect(hasPermission('ADMIN', 'USER_RESET_PASSWORD')).toBe(true);
    expect(hasPermission('ADMIN', 'BOOK_DELETE')).toBe(true);
  });

  it('PERMISSION_CATALOG có mã quyền duy nhất, nhãn mô tả đầy đủ và gắn đúng nhóm', () => {
    const codes = PERMISSION_CATALOG.map((item) => item.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const item of PERMISSION_CATALOG) {
      expect(item.label.trim().length).toBeGreaterThan(3);
      expect(item.group.trim().length).toBeGreaterThan(2);
      expect(item.description.trim().length).toBeGreaterThan(5);
    }
  });

  it('getPermissionsForRole trả về bản sao độc lập, không bị mutate ngược vào ma trận gốc', () => {
    const perms = getPermissionsForRole('READER');
    const beforeCount = perms.length;
    perms.push('USER_DELETE' as never);
    expect(getPermissionsForRole('READER').length).toBe(beforeCount);
    expect(hasPermission('READER', 'USER_RESET_PASSWORD')).toBe(false);
  });
});
