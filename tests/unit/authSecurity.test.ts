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
});
