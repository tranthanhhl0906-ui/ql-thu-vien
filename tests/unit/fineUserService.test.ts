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
      findAuthByIdentifier: vi.fn(),
      findByUsername: vi.fn().mockReturnValue(undefined),
      findByEmail: vi.fn().mockReturnValue(undefined),
      findByMemberCode: vi.fn().mockReturnValue(undefined),
      findById: vi.fn(),
      findAll: vi.fn().mockReturnValue([]),
      getMaxReaderSequence: vi.fn().mockReturnValue(0),
      create: vi.fn().mockImplementation((input) => ({
        id: 10,
        username: input.username,
        member_code: input.member_code,
        full_name: input.full_name,
        email: input.email,
        role: input.role,
        phone: input.phone,
        status: input.status,
        created_at: '2026-06-01',
      })),
      updateUser: vi.fn().mockImplementation((id, input) => ({
        id,
        username: 'svtest',
        member_code: 'A45999',
        full_name: input.full_name ?? 'SV Test',
        email: 'sv@tlu.vn',
        role: input.role ?? 'READER',
        phone: input.phone ?? '',
        status: 'ACTIVE',
        created_at: '2026-06-01',
      })),
      updatePassword: vi.fn(),
      updateStatus: vi.fn().mockImplementation((id, status) => ({
        id,
        username: 'svtest',
        member_code: 'A45999',
        full_name: 'SV Test',
        email: 'sv@tlu.vn',
        role: 'READER',
        phone: '',
        status,
        created_at: '2026-06-01',
      })),
      countActiveByRole: vi.fn().mockReturnValue(2),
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
      username: 'admin',
      member_code: 'AD001',
      full_name: 'Admin',
      email: 'admin@tlu.vn',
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

    // Chặn khóa ADMIN hoạt động cuối cùng -> 400
    vi.mocked(userRepo.findById).mockReturnValueOnce({
      id: 2,
      username: 'admin02',
      member_code: 'AD002',
      full_name: 'Admin 2',
      email: 'ad2@tlu.vn',
      role: 'ADMIN',
      phone: '',
      status: 'ACTIVE',
      created_at: '',
    });
    vi.mocked(userRepo.countActiveByRole).mockReturnValueOnce(1);
    expect(() => svc.updateStatus(1, 'ADMIN', 2, 'LOCKED')).toThrow('cuối cùng');
  });

  it('UserService updateUser phân quyền & resetPassword kiểm tra RBAC và tự hạ vai trò (400)', () => {
    const userRepo: IUserRepository = {
      findAuthByIdentifier: vi.fn(),
      findByUsername: vi.fn(),
      findByEmail: vi.fn(),
      findByMemberCode: vi.fn(),
      findById: vi.fn().mockReturnValue({
        id: 3,
        username: 'sv03',
        member_code: 'A45103',
        full_name: 'Bạn đọc 3',
        email: 'sv03@tlu.vn',
        role: 'READER',
        phone: '0900',
        status: 'ACTIVE',
        created_at: '',
      }),
      findAll: vi.fn().mockReturnValue([]),
      getMaxReaderSequence: vi.fn().mockReturnValue(0),
      create: vi.fn(),
      updateUser: vi.fn().mockImplementation((id, input) => ({
        id,
        username: 'sv03',
        member_code: 'A45103',
        full_name: input.full_name ?? 'Bạn đọc 3',
        email: 'sv03@tlu.vn',
        role: input.role ?? 'READER',
        phone: input.phone ?? '0900',
        status: 'ACTIVE',
        created_at: '',
      })),
      updatePassword: vi.fn(),
      updateStatus: vi.fn(),
      countActiveByRole: vi.fn().mockReturnValue(2),
    };
    const auditRepo: IAuditLogRepository = {
      create: vi.fn().mockImplementation((x) => ({ id: 1, ...x, created_at: '2026-06-01' })),
      listRecent: vi.fn().mockReturnValue([]),
    };
    const svc = new UserService(userRepo, auditRepo);

    // LIBRARIAN đổi vai trò -> 403
    expect(() => svc.updateUser(2, 'LIBRARIAN', 3, { role: 'LIBRARIAN' })).toThrow('Chỉ Quản trị viên');

    // Tự hạ vai trò -> 400
    vi.mocked(userRepo.findById).mockReturnValueOnce({
      id: 1,
      username: 'admin',
      member_code: 'AD001',
      full_name: 'Admin',
      email: 'ad@tlu.vn',
      role: 'ADMIN',
      phone: '',
      status: 'ACTIVE',
      created_at: '',
    });
    expect(() => svc.updateUser(1, 'ADMIN', 1, { role: 'LIBRARIAN' })).toThrow('tự hạ vai trò');

    // Admin đổi vai trò hợp lệ
    const promoted = svc.updateUser(1, 'ADMIN', 3, { role: 'LIBRARIAN', full_name: 'Bạn đọc 3 (QL)' });
    expect(promoted.role).toBe('LIBRARIAN');
    expect(promoted.full_name).toBe('Bạn đọc 3 (QL)');

    // Admin reset mật khẩu & LIBRARIAN bị chặn
    expect(() => svc.resetPassword(2, 'LIBRARIAN', 3, 'NewPass@123')).toThrow('Chỉ Quản trị viên');
    svc.resetPassword(1, 'ADMIN', 3, 'NewPass@123');
    expect(userRepo.updatePassword).toHaveBeenCalledTimes(1);
  });
});
