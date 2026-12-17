import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../domain/errors.js';
import { UserRole } from '../repositories/interfaces.js';
import { AuthPayload } from '../services/authService.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export function authenticate(jwtSecret: string) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new AppError('Vui lòng đăng nhập để tiếp tục.', 401));
      return;
    }

    const token = header.slice(7).trim();
    try {
      const decoded = jwt.verify(token, jwtSecret) as AuthPayload;
      req.user = decoded;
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
