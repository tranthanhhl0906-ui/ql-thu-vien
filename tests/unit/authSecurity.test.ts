import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/server/domain/errors.js';
import { IAuditLogRepository, IUserRepository } from '../../src/server/repositories/interfaces.js';
import { AuthService } from '../../src/server/services/authService.js';

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (/\.(ts|tsx|html)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Anti-Exposure & AuthSecurity — Bảo mật Đăng nhập / Đăng ký', () => {
  it('Frontend src/client/ tuyệt đối không chứa tài khoản/mật khẩu hardcode hay password_hash', () => {
    const clientFiles = collectFiles(path.resolve(process.cwd(), 'src/client'));
    const forbidden = /(Admin@123|ThuThu@123|SinhVien@123|password_hash)/;
    for (const file of clientFiles) {
      const content = fs.readFileSync(file, 'utf-8');
      expect(content, `Phát hiện thông tin nhạy cảm hardcode trong ${file}`).not.toMatch(forbidden);
    }
  });

  it('Backend src/server/ tuyệt đối không dùng SELECT * FROM users', () => {
    const serverFiles = collectFiles(path.resolve(process.cwd(), 'src/server'));
    for (const file of serverFiles) {
      const content = fs.readFileSync(file, 'utf-8');
      expect(content, `Phát hiện SELECT * FROM users trong ${file}`).not.toMatch(/SELECT\s+\*\s+FROM\s+users/i);
    }
  });

  it('AuthService.register băm mật khẩu bcrypt, kiểm tra xác nhận/trùng lặp và không trả về mật khẩu', () => {
    let savedHash = '';
    const userRepo: IUserRepository = {
      findAuthByIdentifier: vi.fn(),
      findByUsername: vi.fn().mockReturnValue(undefined),
      findByEmail: vi.fn().mockReturnValue(undefined),
      findByMemberCode: vi.fn().mockReturnValue(undefined),
      findById: vi.fn(),
      findAll: vi.fn().mockReturnValue([]),
      getMaxReaderSequence: vi.fn().mockReturnValue(0),
      create: vi.fn().mockImplementation((input) => {
        savedHash = input.password_hash;
        return {
          id: 50,
          username: input.username,
          member_code: input.member_code,
          full_name: input.full_name,
          email: input.email,
          role: input.role,
          phone: input.phone,
          status: input.status,
          created_at: '2026-12-18',
        };
      }),
      updateUser: vi.fn(),
      updatePassword: vi.fn(),
      updateStatus: vi.fn(),
      countActiveByRole: vi.fn().mockReturnValue(1),
    };
    const auditRepo: IAuditLogRepository = {
      create: vi.fn().mockImplementation((x) => ({ id: 1, ...x, created_at: '2026-12-18' })),
      listRecent: vi.fn().mockReturnValue([]),
    };

    const svc = new AuthService(userRepo, 'test-secret', auditRepo);

    expect(() =>
      svc.register({
        full_name: 'Nguyễn Văn A',
        username: 'a',
        email: 'a@tlu.vn',
        password: 'SecretPass@1',
        confirm_password: 'SecretPass@1',
      })
    ).toThrow(AppError);

    expect(() =>
      svc.register({
        full_name: 'Nguyễn Văn A',
        username: 'nguyenvana',
        email: 'a@tlu.vn',
        password: 'SecretPass@1',
        confirm_password: 'KhacMatKhau',
      })
    ).toThrow('không khớp');

    const res = svc.register({
      full_name: 'Nguyễn Văn A',
      username: 'NguyenVanA',
      email: 'NguyenVanA@thanglong.edu.vn',
      password: 'SecretPass@1',
      confirm_password: 'SecretPass@1',
    });

    expect(res.username).toBe('nguyenvana');
    expect(JSON.stringify(res)).not.toContain('SecretPass@1');
    expect(JSON.stringify(res)).not.toContain('password_hash');
    expect(savedHash.startsWith('$2')).toBe(true);
    expect(bcrypt.compareSync('SecretPass@1', savedHash)).toBe(true);

    // Cho phép đăng nhập bằng username
    vi.mocked(userRepo.findAuthByIdentifier).mockReturnValueOnce({
      id: 50,
      username: 'nguyenvana',
      member_code: 'BD-0001',
      full_name: 'Nguyễn Văn A',
      email: 'nguyenvana@thanglong.edu.vn',
      password_hash: savedHash,
      role: 'READER',
      phone: '',
      status: 'ACTIVE',
      created_at: '2026-12-18',
    });

    const logged = svc.login('nguyenvana', 'SecretPass@1');
    expect(logged.user.username).toBe('nguyenvana');
    expect(logged.user.role).toBe('READER');
    expect('password_hash' in logged.user).toBe(false);
  });

  it('AuthService.register từ chối họ tên quá ngắn (< 2 ký tự) và mật khẩu < 6 ký tự (400)', () => {
    const userRepo = {
      findByUsername: vi.fn(),
      findByEmail: vi.fn(),
    } as unknown as IUserRepository;
    const svc = new AuthService(userRepo, 'test-secret');

    expect(() =>
      svc.register({
        full_name: 'A',
        username: 'validuser',
        email: 'a@tlu.vn',
        password: 'SecretPass@1',
        confirm_password: 'SecretPass@1',
      })
    ).toThrow('ít nhất 2 ký tự');

    expect(() =>
      svc.register({
        full_name: 'Nguyễn Văn B',
        username: 'validuser',
        email: 'b@tlu.vn',
        password: '123',
        confirm_password: '123',
      })
    ).toThrow('ít nhất 6 ký tự');
  });

  it('AuthService.register trả 409 khi trùng username hoặc email', () => {
    const baseUser = {
      id: 1,
      username: 'existuser',
      member_code: 'BD-0001',
      full_name: 'Người Cũ',
      email: 'exist@tlu.vn',
      role: 'READER' as const,
      phone: '',
      status: 'ACTIVE' as const,
      created_at: '2026-12-18',
    };
    const userRepo = {
      findByUsername: vi.fn().mockReturnValueOnce(baseUser).mockReturnValueOnce(undefined),
      findByEmail: vi.fn().mockReturnValue(baseUser),
    } as unknown as IUserRepository;
    const svc = new AuthService(userRepo, 'test-secret');

    expect(() =>
      svc.register({
        full_name: 'Người Mới',
        username: 'existuser',
        email: 'new@tlu.vn',
        password: 'SecretPass@1',
      })
    ).toThrow('đã được sử dụng');

    expect(() =>
      svc.register({
        full_name: 'Người Mới',
        username: 'newuser',
        email: 'exist@tlu.vn',
        password: 'SecretPass@1',
      })
    ).toThrow('đã được đăng ký');
  });

  it('AuthService.register thực thi trong UnitOfWork và sinh mã BD-0002 nối tiếp', () => {
    const runInTransaction = vi.fn(<T>(fn: () => T): T => fn());
    const userRepo = {
      findByUsername: vi.fn().mockReturnValue(undefined),
      findByEmail: vi.fn().mockReturnValue(undefined),
      getMaxReaderSequence: vi.fn().mockReturnValue(1),
      create: vi.fn().mockImplementation((input) => ({ id: 51, ...input, created_at: '2026-12-18' })),
    } as unknown as IUserRepository;
    const svc = new AuthService(userRepo, 'test-secret', undefined, {
      runInTransaction: runInTransaction as <T>(fn: () => T) => T,
    });

    const result = svc.register({
      full_name: 'Trần Thị Hoa',
      username: 'hoatran',
      email: 'hoatran@tlu.vn',
      password: 'Password@123',
      confirm_password: 'Password@123',
    });

    expect(runInTransaction).toHaveBeenCalledTimes(1);
    expect(vi.mocked(userRepo.create)).toHaveBeenCalledWith(
      expect.objectContaining({ member_code: 'BD-0002', role: 'READER', status: 'ACTIVE' })
    );
    expect(result.username).toBe('hoatran');
  });

  it('AuthService.login trả 400 khi thiếu thông tin đăng nhập hoặc mật khẩu', () => {
    const userRepo = { findAuthByIdentifier: vi.fn() } as unknown as IUserRepository;
    const svc = new AuthService(userRepo, 'test-secret');
    expect(() => svc.login('   ', 'Password@123')).toThrow('Vui lòng nhập đầy đủ');
    expect(() => svc.login('sv01', '')).toThrow('Vui lòng nhập đầy đủ');
  });

  it('AuthService.login trả 401 khi không tìm thấy tài khoản hoặc sai mật khẩu', () => {
    const hash = bcrypt.hashSync('CorrectPass@1', 10);
    const userRepo = {
      findAuthByIdentifier: vi
        .fn()
        .mockReturnValueOnce(undefined)
        .mockReturnValueOnce({
          id: 10,
          username: 'sv01',
          member_code: 'A45101',
          full_name: 'SV 01',
          email: 'sv01@tlu.vn',
          password_hash: hash,
          role: 'READER',
          phone: '',
          status: 'ACTIVE',
          created_at: '2026-12-18',
        }),
    } as unknown as IUserRepository;
    const svc = new AuthService(userRepo, 'test-secret');

    expect(() => svc.login('unknown', 'CorrectPass@1')).toThrow('không chính xác');
    expect(() => svc.login('sv01', 'WrongPass@999')).toThrow('không chính xác');
  });

  it('AuthService.login trả 403 khi tài khoản đang ở trạng thái LOCKED', () => {
    const hash = bcrypt.hashSync('CorrectPass@1', 10);
    const userRepo = {
      findAuthByIdentifier: vi.fn().mockReturnValue({
        id: 20,
        username: 'sv15',
        member_code: 'A45115',
        full_name: 'SV 15',
        email: 'sv15@tlu.vn',
        password_hash: hash,
        role: 'READER',
        phone: '',
        status: 'LOCKED',
        created_at: '2026-12-18',
      }),
    } as unknown as IUserRepository;
    const svc = new AuthService(userRepo, 'test-secret');

    try {
      svc.login('sv15', 'CorrectPass@1');
      expect.unreachable('Phải ném AppError 403');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
    }
  });

  it('AuthService.getProfile trả về SafeUserDto không chứa password_hash và ném 404 nếu không tồn tại', () => {
    const userRepo = {
      findById: vi
        .fn()
        .mockReturnValueOnce({
          id: 5,
          username: 'sv05',
          member_code: 'A45105',
          full_name: 'SV 05',
          email: 'sv05@tlu.vn',
          role: 'READER',
          phone: '0912345605',
          status: 'ACTIVE',
          created_at: '2026-12-18',
        })
        .mockReturnValueOnce(undefined),
    } as unknown as IUserRepository;
    const svc = new AuthService(userRepo, 'test-secret');

    const profile = svc.getProfile(5);
    expect(profile.username).toBe('sv05');
    expect('password_hash' in profile).toBe(false);
    expect(() => svc.getProfile(999)).toThrow('Không tìm thấy người dùng');
  });
});
