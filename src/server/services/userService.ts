import bcrypt from 'bcryptjs';
import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import { addDaysIso } from '../domain/loanPolicy.js';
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
      username: u.username,
      member_code: u.member_code,
      full_name: u.full_name,
      email: u.email,
      role: u.role,
      phone: u.phone,
      status: u.status,
      card_expires_at: u.card_expires_at,
      created_at: u.created_at,
    }));
  }

  createUser(
    actorId: number,
    actorRole: UserRole,
    input: {
      username?: string;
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
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanMemberCode = input.member_code.trim();
    if (this.userRepo.findByEmail(cleanEmail)) {
      throw new AppError(`Email "${cleanEmail}" đã được đăng ký.`, 409);
    }
    if (this.userRepo.findByMemberCode(cleanMemberCode)) {
      throw new AppError(`Mã thẻ "${cleanMemberCode}" đã tồn tại.`, 409);
    }

    let finalUsername = input.username?.trim().toLowerCase();
    if (finalUsername) {
      if (this.userRepo.findByUsername(finalUsername)) {
        throw new AppError(`Tên đăng nhập "${finalUsername}" đã được sử dụng.`, 409);
      }
    } else {
      const emailPrefix = cleanEmail.split('@')[0] || cleanMemberCode.toLowerCase();
      finalUsername = this.userRepo.findByUsername(emailPrefix)
        ? cleanMemberCode.toLowerCase()
        : emailPrefix;
    }

    const passwordHash = bcrypt.hashSync(input.password, 10);
    const created = this.userRepo.create({
      username: finalUsername,
      member_code: cleanMemberCode,
      full_name: input.full_name.trim(),
      email: cleanEmail,
      password_hash: passwordHash,
      role: input.role,
      phone: input.phone?.trim() ?? '',
      status: 'ACTIVE',
      card_expires_at: addDaysIso(getTodayIso(), 365),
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
      username: created.username,
      member_code: created.member_code,
      full_name: created.full_name,
      email: created.email,
      role: created.role,
      phone: created.phone,
      status: created.status,
      card_expires_at: created.card_expires_at,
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
      username: updated.username,
      member_code: updated.member_code,
      full_name: updated.full_name,
      email: updated.email,
      role: updated.role,
      phone: updated.phone,
      status: updated.status,
      card_expires_at: updated.card_expires_at,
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
      username: updated.username,
      member_code: updated.member_code,
      full_name: updated.full_name,
      email: updated.email,
      role: updated.role,
      phone: updated.phone,
      status: updated.status,
      card_expires_at: updated.card_expires_at,
      created_at: updated.created_at,
    };
  }

  renewReaderCard(
    actorId: number,
    actorRole: UserRole,
    userId: number,
    days = 365,
    today: string = getTodayIso()
  ): SafeUserDto {
    if (actorRole !== 'ADMIN' && actorRole !== 'LIBRARIAN') {
      throw new AppError('Chỉ Thủ thư hoặc Quản trị viên mới được gia hạn thẻ độc giả.', 403);
    }
    const existing = this.userRepo.findById(userId);
    if (!existing) {
      throw new AppError('Không tìm thấy tài khoản người dùng.', 404);
    }
    if (existing.role !== 'READER') {
      throw new AppError('Chỉ áp dụng gia hạn thẻ cho tài khoản Bạn đọc.', 400);
    }
    const baseDate =
      existing.card_expires_at && existing.card_expires_at > today ? existing.card_expires_at : today;
    const nextExpiry = addDaysIso(baseDate, Math.max(30, Math.min(1825, days)));
    const updated = this.userRepo.renewCard ? this.userRepo.renewCard(userId, nextExpiry)! : existing;

    this.auditRepo.create({
      actor_id: actorId,
      action: 'RENEW_CARD',
      entity_type: 'user',
      entity_id: userId,
      detail: `Gia hạn thẻ ${existing.member_code} đến ${nextExpiry}`,
    });

    return {
      id: updated.id,
      username: updated.username,
      member_code: updated.member_code,
      full_name: updated.full_name,
      email: updated.email,
      role: updated.role,
      phone: updated.phone,
      status: updated.status,
      card_expires_at: updated.card_expires_at ?? nextExpiry,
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
