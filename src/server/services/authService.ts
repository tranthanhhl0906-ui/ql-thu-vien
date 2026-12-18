import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { formatReaderCode } from '../domain/codeFormat.js';
import { AppError } from '../domain/errors.js';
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
  created_at: string;
}

const USERNAME_REGEX = /^[a-z0-9._-]{3,50}$/;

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
    if (!user) {
      throw new AppError('Tài khoản hoặc mật khẩu không chính xác.', 401);
    }
    if (user.status !== 'ACTIVE') {
      throw new AppError('Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên.', 403);
    }
    const matched = bcrypt.compareSync(password, user.password_hash);
    if (!matched) {
      throw new AppError('Tài khoản hoặc mật khẩu không chính xác.', 401);
    }

    const payload: AuthPayload = {
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
      memberCode: user.member_code,
    };

    const token = jwt.sign(payload, this.jwtSecret, { expiresIn: '12h' });
    return {
      token,
      user: toSafeUserDto(user),
      permissions: getPermissionsForRole(user.role),
    };
  }

  getProfile(userId: number): SafeUserDto {
    const user = this.userRepo.findById(userId);
    if (!user) {
      throw new AppError('Không tìm thấy người dùng.', 404);
    }
    return toSafeUserDto(user);
  }
}
