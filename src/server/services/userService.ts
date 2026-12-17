import bcrypt from 'bcryptjs';
import { AppError } from '../domain/errors.js';
import {
  IAuditLogRepository,
  IUserRepository,
  UserRole,
  UserStatus,
} from '../repositories/interfaces.js';
import { SafeUserDto } from './authService.js';

export class UserService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly auditRepo: IAuditLogRepository
  ) {}

  listUsers(role?: UserRole): SafeUserDto[] {
    return this.userRepo.findAll(role).map((u) => ({
      id: u.id,
      member_code: u.member_code,
      full_name: u.full_name,
      email: u.email,
      role: u.role,
      phone: u.phone,
      status: u.status,
      created_at: u.created_at,
    }));
  }

  createUser(
    actorId: number,
    actorRole: UserRole,
    input: {
      member_code: string;
      full_name: string;
      email: string;
      password: string;
      role: UserRole;
      phone?: string;
    }
  ): SafeUserDto {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên được quản lý tài khoản.', 403);
    }
    if (this.userRepo.findByEmail(input.email.trim())) {
      throw new AppError(`Email "${input.email}" đã được đăng ký.`, 409);
    }

    const passwordHash = bcrypt.hashSync(input.password, 10);
    const created = this.userRepo.create({
      member_code: input.member_code.trim(),
      full_name: input.full_name.trim(),
      email: input.email.trim(),
      password_hash: passwordHash,
      role: input.role,
      phone: input.phone?.trim() ?? '',
      status: 'ACTIVE',
    });

    this.auditRepo.create({
      actor_id: actorId,
      action: 'CREATE_USER',
      entity_type: 'user',
      entity_id: created.id,
      detail: `Tạo tài khoản ${created.member_code} (${created.role})`,
    });

    return {
      id: created.id,
      member_code: created.member_code,
      full_name: created.full_name,
      email: created.email,
      role: created.role,
      phone: created.phone,
      status: created.status,
      created_at: created.created_at,
    };
  }

  updateStatus(
    actorId: number,
    actorRole: UserRole,
    userId: number,
    status: UserStatus
  ): SafeUserDto {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên được quản lý tài khoản.', 403);
    }
    if (actorId === userId && status === 'LOCKED') {
      throw new AppError('Không thể tự khóa tài khoản đang đăng nhập.', 400);
    }
    const existing = this.userRepo.findById(userId);
    if (!existing) {
      throw new AppError('Không tìm thấy tài khoản người dùng.', 404);
    }
    if (
      existing.role === 'ADMIN' &&
      existing.status === 'ACTIVE' &&
      status === 'LOCKED' &&
      this.userRepo.countActiveByRole('ADMIN') <= 1
    ) {
      throw new AppError('Không thể khóa Quản trị viên hoạt động cuối cùng của hệ thống.', 400);
    }
    const updated = this.userRepo.updateStatus(userId, status)!;
    this.auditRepo.create({
      actor_id: actorId,
      action: 'UPDATE_USER_STATUS',
      entity_type: 'user',
      entity_id: userId,
      detail: `Chuyển trạng thái ${updated.member_code} sang ${status}`,
    });
    return {
      id: updated.id,
      member_code: updated.member_code,
      full_name: updated.full_name,
      email: updated.email,
      role: updated.role,
      phone: updated.phone,
      status: updated.status,
      created_at: updated.created_at,
    };
  }

  updateUser(
    actorId: number,
    actorRole: UserRole,
    userId: number,
    input: { full_name?: string; phone?: string; role?: UserRole }
  ): SafeUserDto {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên được cập nhật và phân quyền tài khoản.', 403);
    }
    const existing = this.userRepo.findById(userId);
    if (!existing) {
      throw new AppError('Không tìm thấy tài khoản người dùng.', 404);
    }
    if (input.role && input.role !== existing.role) {
      if (actorId === userId && input.role !== 'ADMIN') {
        throw new AppError('Không thể tự hạ vai trò Quản trị viên đang đăng nhập.', 400);
      }
      if (
        existing.role === 'ADMIN' &&
        existing.status === 'ACTIVE' &&
        input.role !== 'ADMIN' &&
        this.userRepo.countActiveByRole('ADMIN') <= 1
      ) {
        throw new AppError('Không thể hạ vai trò Quản trị viên hoạt động cuối cùng.', 400);
      }
    }

    const updated = this.userRepo.updateUser(userId, {
      full_name: input.full_name?.trim(),
      phone: input.phone?.trim(),
      role: input.role,
    })!;

    const roleChanged = Boolean(input.role && input.role !== existing.role);
    this.auditRepo.create({
      actor_id: actorId,
      action: roleChanged ? 'CHANGE_USER_ROLE' : 'UPDATE_USER',
      entity_type: 'user',
      entity_id: userId,
      detail: roleChanged
        ? `Phân quyền ${updated.member_code}: ${existing.role} -> ${updated.role}`
        : `Cập nhật hồ sơ ${updated.member_code}`,
    });

    return {
      id: updated.id,
      member_code: updated.member_code,
      full_name: updated.full_name,
      email: updated.email,
      role: updated.role,
      phone: updated.phone,
      status: updated.status,
      created_at: updated.created_at,
    };
  }

  resetPassword(
    actorId: number,
    actorRole: UserRole,
    userId: number,
    newPassword: string
  ): void {
    if (actorRole !== 'ADMIN') {
      throw new AppError('Chỉ Quản trị viên được đặt lại mật khẩu tài khoản.', 403);
    }
    if (!newPassword || newPassword.length < 6) {
      throw new AppError('Mật khẩu mới phải có ít nhất 6 ký tự.', 400);
    }
    const existing = this.userRepo.findById(userId);
    if (!existing) {
      throw new AppError('Không tìm thấy tài khoản người dùng.', 404);
    }
    const passwordHash = bcrypt.hashSync(newPassword, 10);
    this.userRepo.updatePassword(userId, passwordHash);
    this.auditRepo.create({
      actor_id: actorId,
      action: 'RESET_PASSWORD',
      entity_type: 'user',
      entity_id: userId,
      detail: `Đặt lại mật khẩu cho tài khoản ${existing.member_code}`,
    });
  }
}
