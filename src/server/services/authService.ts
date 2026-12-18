import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { formatReaderCode } from '../domain/codeFormat.js';
import { getTodayIso } from '../domain/dateUtils.js';
import { AppError } from '../domain/errors.js';
import { addDaysIso } from '../domain/loanPolicy.js';
import { getPermissionsForRole, Permission } from '../domain/permissions.js';
import {
  IAuditLogRepository,
  IUnitOfWork,
  IUserRepository,
  PublicUserRecord,
  UserRole,
} from '../repositories/interfaces.js';

export interface AuthPayload {
  userId: number;
  username: string;
  email: string;
  role: UserRole;
  fullName: string;
  memberCode: string;
  /** Phiên bản mật khẩu tại thời điểm cấp token; lệch với CSDL => token bị thu hồi. */
  tokenVersion?: number;
}

export interface SafeUserDto {
  id: number;
  username: string;
  member_code: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  status: 'ACTIVE' | 'LOCKED';
  card_expires_at?: string;
  created_at: string;
}

const USERNAME_REGEX = /^[a-z0-9._-]{3,50}$/;
// Hash giả dùng khi không tìm thấy tài khoản để thời gian phản hồi tương đương (chống dò tài khoản)
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('qlthuvien-dummy-password', 10);

function toSafeUserDto(user: PublicUserRecord): SafeUserDto {
  return {
    id: user.id,
    username: user.username,
    member_code: user.member_code,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    status: user.status,
    card_expires_at: user.card_expires_at,
    created_at: user.created_at,
  };
}

export class AuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly jwtSecret: string,
    private readonly auditRepo?: IAuditLogRepository,
    private readonly uow?: IUnitOfWork
  ) {}

  register(input: {
    full_name: string;
    username: string;
    email: string;
    password: string;
    confirm_password?: string;
    phone?: string;
  }): { message: string; username: string } {
    const username = input.username.trim().toLowerCase();
    const email = input.email.trim().toLowerCase();
    const fullName = input.full_name.trim();

    if (!USERNAME_REGEX.test(username)) {
      throw new AppError(
        'Tên đăng nhập gồm 3–50 ký tự chữ thường, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-).',
        400
      );
    }
    if (fullName.length < 2) {
      throw new AppError('Họ và tên phải có ít nhất 2 ký tự.', 400);
    }
    if (!input.password || input.password.length < 6) {
      throw new AppError('Mật khẩu phải có ít nhất 6 ký tự.', 400);
    }
    if (input.confirm_password !== undefined && input.password !== input.confirm_password) {
      throw new AppError('Mật khẩu xác nhận không khớp.', 400);
    }

    const execute = () => {
      if (this.userRepo.findByUsername(username)) {
        throw new AppError(`Tên đăng nhập "${username}" đã được sử dụng.`, 409);
      }
      if (this.userRepo.findByEmail(email)) {
        throw new AppError(`Email "${email}" đã được đăng ký.`, 409);
      }

      const memberCode = formatReaderCode(this.userRepo.getMaxReaderSequence() + 1);
      const passwordHash = bcrypt.hashSync(input.password, 10);
      const created = this.userRepo.create({
        username,
        member_code: memberCode,
        full_name: fullName,
        email,
        password_hash: passwordHash,
        role: 'READER',
        phone: input.phone?.trim() ?? '',
        status: 'ACTIVE',
        card_expires_at: addDaysIso(getTodayIso(), 365),
      });

      this.auditRepo?.create({
        actor_id: created.id,
        action: 'REGISTER_USER',
        entity_type: 'user',
        entity_id: created.id,
        detail: `Bạn đọc tự đăng ký tài khoản ${created.username} (${created.member_code})`,
      });

      return {
        message: 'Đăng ký tài khoản thành công. Vui lòng đăng nhập.',
        username: created.username,
      };
    };

    return this.uow ? this.uow.runInTransaction(execute) : execute();
  }

  login(
    identifier: string,
    password: string
  ): { token: string; user: SafeUserDto; permissions: Permission[] } {
    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      throw new AppError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.', 400);
    }

    const user = this.userRepo.findAuthByIdentifier(cleanId);
    // Luôn so khớp mật khẩu TRƯỚC khi tiết lộ trạng thái khóa, để người lạ không dò được tài khoản
    const matched = bcrypt.compareSync(password, user?.password_hash ?? DUMMY_PASSWORD_HASH);
    if (!user || !matched) {
      throw new AppError('Tài khoản hoặc mật khẩu không chính xác.', 401);
    }
    if (user.status !== 'ACTIVE') {
      throw new AppError('Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên.', 403);
    }

    return {
      token: this.signToken(user),
      user: toSafeUserDto(user),
      permissions: getPermissionsForRole(user.role),
    };
  }

  private signToken(user: PublicUserRecord): string {
    const payload: AuthPayload = {
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
      memberCode: user.member_code,
      tokenVersion: user.token_version ?? 0,
    };
    return jwt.sign(payload, this.jwtSecret, { expiresIn: '12h' });
  }

  getProfile(userId: number): SafeUserDto {
    const user = this.userRepo.findById(userId);
    if (!user) {
      throw new AppError('Không tìm thấy người dùng.', 404);
    }
    return toSafeUserDto(user);
  }

  updateProfile(
    userId: number,
    input: { full_name: string; phone?: string }
  ): SafeUserDto {
    const cleanName = input.full_name.trim();
    if (cleanName.length < 2) {
      throw new AppError('Họ và tên phải có ít nhất 2 ký tự.', 400);
    }
    const existing = this.userRepo.findById(userId);
    if (!existing) {
      throw new AppError('Không tìm thấy người dùng.', 404);
    }
    const cleanPhone = input.phone?.trim() ?? existing.phone;
    const updated = this.userRepo.updateOwnProfile
      ? this.userRepo.updateOwnProfile(userId, { full_name: cleanName, phone: cleanPhone })
      : this.userRepo.updateUser(userId, { full_name: cleanName, phone: cleanPhone });

    this.auditRepo?.create({
      actor_id: userId,
      action: 'UPDATE_OWN_PROFILE',
      entity_type: 'user',
      entity_id: userId,
      detail: `Người dùng ${existing.member_code} tự cập nhật thông tin cá nhân`,
    });

    return toSafeUserDto(updated ?? existing);
  }

  changePassword(
    userId: number,
    input: { current_password: string; new_password: string; confirm_password?: string }
  ): { token: string } {
    const publicUser = this.userRepo.findById(userId);
    if (!publicUser) {
      throw new AppError('Không tìm thấy người dùng.', 404);
    }
    if (!input.new_password || input.new_password.length < 6) {
      throw new AppError('Mật khẩu mới phải có ít nhất 6 ký tự.', 400);
    }
    if (input.confirm_password !== undefined && input.new_password !== input.confirm_password) {
      throw new AppError('Mật khẩu xác nhận không khớp.', 400);
    }
    const authUser = this.userRepo.findAuthByIdentifier(publicUser.username);
    if (!authUser || !bcrypt.compareSync(input.current_password, authUser.password_hash)) {
      throw new AppError('Mật khẩu hiện tại không chính xác.', 400);
    }
    const nextHash = bcrypt.hashSync(input.new_password, 10);
    this.userRepo.updatePassword(userId, nextHash);
    this.auditRepo?.create({
      actor_id: userId,
      action: 'CHANGE_OWN_PASSWORD',
      entity_type: 'user',
      entity_id: userId,
      detail: `Người dùng ${publicUser.member_code} đã đổi mật khẩu cá nhân`,
    });
    // Các phiên cũ bị thu hồi (token_version tăng); cấp token mới cho phiên hiện tại
    const refreshed = this.userRepo.findById(userId) ?? publicUser;
    return { token: this.signToken(refreshed) };
  }
}
