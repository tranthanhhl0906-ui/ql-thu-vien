import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/server/domain/errors.js';
import {
  IAuditLogRepository,
  IFineRepository,
  IUserRepository,
} from '../../src/server/repositories/interfaces.js';
import { FineService } from '../../src/server/services/fineService.js';
import { UserService } from '../../src/server/services/userService.js';

describe('FineService & UserService - Unit Tests nhánh lỗi và RBAC', () => {
  it('FineService kiểm tra 404, 400 đã xử lý và WAIVED thành công', () => {
    const fineRepo: IFineRepository = {
      listFines: vi.fn().mockReturnValue([]),
      findById: vi.fn(),
      countUnpaidByReader: vi.fn().mockReturnValue(0),
      create: vi.fn(),
      updateStatus: vi.fn().mockImplementation((id, status, paidAt) => ({
        id,
        loan_id: 1,
        reader_id: 3,
        days_late: 3,
        amount: 15_000,
        reason: 'Quá hạn',
        status,
        created_at: '2026-06-01',
        paid_at: paidAt ?? null,
      })),
    };
    const auditRepo: IAuditLogRepository = {
      create: vi.fn().mockImplementation((x) => ({ id: 1, ...x, created_at: '2026-06-02' })),
      listRecent: vi.fn().mockReturnValue([]),
    };

    const svc = new FineService(fineRepo, auditRepo);

    svc.listFines(3, 'READER');
    expect(fineRepo.listFines).toHaveBeenCalledWith({ readerId: 3, status: undefined });
    svc.listFines(2, 'LIBRARIAN', 'UNPAID');
    expect(fineRepo.listFines).toHaveBeenCalledWith({ status: 'UNPAID' });

    vi.mocked(fineRepo.findById).mockReturnValueOnce(undefined);
    expect(() => svc.payOrWaiveFine(99, 2, 'PAID')).toThrow('Không tìm thấy');

    vi.mocked(fineRepo.findById).mockReturnValueOnce({
      id: 1,
      loan_id: 1,
      reader_id: 3,
      days_late: 3,
      amount: 15_000,
      reason: 'Quá hạn',
      status: 'PAID',
      created_at: '2026-06-01',
      paid_at: '2026-06-02',
    });
    expect(() => svc.payOrWaiveFine(1, 2, 'PAID')).toThrow('đã được xử lý');

    vi.mocked(fineRepo.findById).mockReturnValueOnce({
      id: 2,
      loan_id: 2,
      reader_id: 3,
      days_late: 2,
      amount: 10_000,
      reason: 'Quá hạn',
      status: 'UNPAID',
      created_at: '2026-06-01',
      paid_at: null,
    });
    const waived = svc.payOrWaiveFine(2, 2, 'WAIVED', '2026-06-03');
    expect(waived.status).toBe('WAIVED');
  });

  it('UserService chặn LIBRARIAN tạo/khóa tài khoản (403), trùng email (409), tự khóa (400), không tìm thấy (404)', () => {
    const userRepo: IUserRepository = {
      findByEmail: vi.fn().mockReturnValue(undefined),
      findById: vi.fn(),
      findAll: vi.fn().mockReturnValue([]),
      create: vi.fn().mockImplementation((input) => ({
        id: 10,
        ...input,
        created_at: '2026-06-01',
      })),
      updateStatus: vi.fn().mockImplementation((id, status) => ({
        id,
        member_code: 'A45999',
        full_name: 'SV Test',
        email: 'sv@tlu.vn',
        password_hash: 'h',
        role: 'READER',
        phone: '',
        status,
        created_at: '2026-06-01',
      })),
    };
    const auditRepo: IAuditLogRepository = {
      create: vi.fn().mockImplementation((x) => ({ id: 1, ...x, created_at: '2026-06-01' })),
      listRecent: vi.fn().mockReturnValue([]),
    };

    const svc = new UserService(userRepo, auditRepo);

    // LIBRARIAN tạo user -> 403
    expect(() =>
      svc.createUser(2, 'LIBRARIAN', {
        member_code: 'A45111',
        full_name: 'Test',
        email: 'a@tlu.vn',
        password: 'Password@123',
        role: 'READER',
      })
    ).toThrow(AppError);

    // Trùng email -> 409
    vi.mocked(userRepo.findByEmail).mockReturnValueOnce({
      id: 1,
      member_code: 'AD001',
      full_name: 'Admin',
      email: 'admin@tlu.vn',
      password_hash: 'h',
      role: 'ADMIN',
      phone: '',
      status: 'ACTIVE',
      created_at: '',
    });
    expect(() =>
      svc.createUser(1, 'ADMIN', {
        member_code: 'AD002',
        full_name: 'Admin 2',
        email: 'admin@tlu.vn',
        password: 'Password@123',
        role: 'ADMIN',
      })
    ).toThrow('đã được đăng ký');

    // LIBRARIAN updateStatus -> 403
    expect(() => svc.updateStatus(2, 'LIBRARIAN', 3, 'LOCKED')).toThrow('Chỉ Quản trị viên');

    // Tự khóa -> 400
    expect(() => svc.updateStatus(1, 'ADMIN', 1, 'LOCKED')).toThrow('tự khóa');

    // Không tìm thấy -> 404
    vi.mocked(userRepo.findById).mockReturnValueOnce(undefined);
    expect(() => svc.updateStatus(1, 'ADMIN', 999, 'LOCKED')).toThrow('Không tìm thấy');
  });
});
