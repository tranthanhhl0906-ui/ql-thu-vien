import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../domain/errors.js';
import { hasPermission, Permission } from '../domain/permissions.js';
import { IUserRepository, UserRole } from '../repositories/interfaces.js';
import { AuthPayload } from '../services/authService.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export function authenticate(jwtSecret: string, userRepo?: IUserRepository) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new AppError('Vui lòng đăng nhập để tiếp tục.', 401));
      return;
    }

    const token = header.slice(7).trim();
    try {
      const decoded = jwt.verify(token, jwtSecret) as AuthPayload;
      if (userRepo) {
        const current = userRepo.findById(decoded.userId);
        if (!current) {
          next(new AppError('Tài khoản không còn tồn tại.', 401));
          return;
        }
        if (current.status !== 'ACTIVE') {
          next(new AppError('Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên.', 403));
          return;
        }
        if ((decoded.tokenVersion ?? 0) !== (current.token_version ?? 0)) {
          next(new AppError('Mật khẩu đã thay đổi, vui lòng đăng nhập lại.', 401));
          return;
        }
        req.user = {
          userId: current.id,
          username: current.username,
          email: current.email,
          role: current.role,
          fullName: current.full_name,
          memberCode: current.member_code,
          tokenVersion: current.token_version ?? 0,
        };
      } else {
        req.user = decoded;
      }
      next();
    } catch {
      next(new AppError('Phiên đăng nhập đã hết hạn hoặc không hợp lệ.', 401));
    }
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Chưa xác thực người dùng.', 401));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError('Bạn không có quyền thực hiện thao tác này.', 403));
      return;
    }
    next();
  };
}

export function requirePermission(...permissions: Permission[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Chưa xác thực người dùng.', 401));
      return;
    }
    const allowed = permissions.every((perm) => hasPermission(req.user!.role, perm));
    if (!allowed) {
      next(new AppError('Bạn không có quyền thực hiện thao tác này.', 403));
      return;
    }
    next();
  };
}
