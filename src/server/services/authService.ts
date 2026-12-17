import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../domain/errors.js';
import { getPermissionsForRole, Permission } from '../domain/permissions.js';
import { IUserRepository, UserRole } from '../repositories/interfaces.js';

export interface AuthPayload {
  userId: number;
  email: string;
  role: UserRole;
  fullName: string;
  memberCode: string;
}

export interface SafeUserDto {
  id: number;
  member_code: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  status: 'ACTIVE' | 'LOCKED';
  created_at: string;
}

export class AuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly jwtSecret: string
  ) {}

  login(email: string, password: string): { token: string; user: SafeUserDto; permissions: Permission[] } {
    const user = this.userRepo.findByEmail(email.trim());
    if (!user) {
      throw new AppError('Email hoặc mật khẩu không chính xác.', 401);
    }
    if (user.status !== 'ACTIVE') {
      throw new AppError('Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên.', 403);
    }
    const matched = bcrypt.compareSync(password, user.password_hash);
    if (!matched) {
      throw new AppError('Email hoặc mật khẩu không chính xác.', 401);
    }

    const payload: AuthPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
      memberCode: user.member_code,
    };

    const token = jwt.sign(payload, this.jwtSecret, { expiresIn: '12h' });
    return {
      token,
      user: {
        id: user.id,
        member_code: user.member_code,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        status: user.status,
        created_at: user.created_at,
      },
      permissions: getPermissionsForRole(user.role),
    };
  }

  getProfile(userId: number): SafeUserDto {
    const user = this.userRepo.findById(userId);
    if (!user) {
      throw new AppError('Không tìm thấy người dùng.', 404);
    }
    return {
      id: user.id,
      member_code: user.member_code,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      status: user.status,
      created_at: user.created_at,
    };
  }
}
