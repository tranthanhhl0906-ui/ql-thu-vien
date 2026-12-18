import { Router } from 'express';
import { z } from 'zod';
import {
  getPermissionsForRole,
  getRolePermissionMatrix,
  PERMISSION_CATALOG,
} from '../domain/permissions.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { AuthService } from '../services/authService.js';

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(100),
  username: z.string().trim().min(3, 'Tên đăng nhập tối thiểu 3 ký tự').max(50),
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
  confirm_password: z.string().optional(),
  phone: z.string().optional(),
});

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(100),
  phone: z.string().trim().max(30).optional(),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  new_password: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự'),
  confirm_password: z.string().optional(),
});

const loginSchema = z
  .object({
    identifier: z.string().optional(),
    username: z.string().optional(),
    email: z.string().optional(),
    password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
  })
  .refine(
    (data) => Boolean((data.identifier || data.username || data.email)?.trim()),
    'Vui lòng nhập tên đăng nhập hoặc email'
  );

export function createAuthRouter(
  authService: AuthService,
  authMiddleware: ReturnType<typeof import('../middleware/auth.js').authenticate>
): Router {
  const router = Router();

  router.post('/register', (req, res, next) => {
    try {
      const parsed = registerSchema.parse(req.body);
      const result = authService.register(parsed);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', (req, res, next) => {
    try {
      const parsed = loginSchema.parse(req.body);
      const identifier = (parsed.identifier || parsed.username || parsed.email || '').trim();
      const result = authService.login(identifier, parsed.password);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', authMiddleware, (req: AuthenticatedRequest, res, next) => {
    try {
      const user = authService.getProfile(req.user!.userId);
      res.json({ user, permissions: getPermissionsForRole(user.role) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/profile', authMiddleware, (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = updateProfileSchema.parse(req.body);
      const user = authService.updateProfile(req.user!.userId, parsed);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/change-password', authMiddleware, (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = changePasswordSchema.parse(req.body);
      authService.changePassword(req.user!.userId, parsed);
      res.json({ ok: true, message: 'Đổi mật khẩu thành công.' });
    } catch (err) {
      next(err);
    }
  });

  router.get('/permissions', authMiddleware, (req: AuthenticatedRequest, res) => {
    res.json({
      role: req.user!.role,
      permissions: getPermissionsForRole(req.user!.role),
      catalog: PERMISSION_CATALOG,
      matrix: getRolePermissionMatrix(),
    });
  });

  return router;
}
