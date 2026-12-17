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
}
