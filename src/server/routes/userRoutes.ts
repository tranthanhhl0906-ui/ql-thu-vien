import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { UserService } from '../services/userService.js';
import { idParamSchema, parseOptionalQuery, userRoleSchema } from './validators.js';

const createUserSchema = z.object({
  username: z.string().trim().min(3).max(50).optional(),
  member_code: z.string().min(3),
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['READER', 'LIBRARIAN', 'ADMIN']),
  phone: z.string().optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().min(2).optional(),
  phone: z.string().optional(),
  role: z.enum(['READER', 'LIBRARIAN', 'ADMIN']).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'LOCKED']),
});

const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự.'),
});

const renewCardSchema = z.object({
  days: z.coerce.number().int().min(30).max(1825).optional(),
});

export function createUserRouter(userService: UserService, authMiddleware: RequestHandler): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', requirePermission('USER_VIEW_LIST'), (req, res, next) => {
    try {
      const role = parseOptionalQuery(userRoleSchema, req.query.role);
      res.json({ users: userService.listUsers(role) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('USER_CREATE'), (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = createUserSchema.parse(req.body);
      const user = userService.createUser(req.user!.userId, req.user!.role, parsed);
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', requirePermission('USER_UPDATE'), (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = updateUserSchema.parse(req.body);
      const user = userService.updateUser(
        req.user!.userId,
        req.user!.role,
        idParamSchema.parse(req.params.id),
        parsed
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id/status',
    requirePermission('USER_LOCK_UNLOCK'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = updateStatusSchema.parse(req.body);
        const user = userService.updateStatus(
          req.user!.userId,
          req.user!.role,
          idParamSchema.parse(req.params.id),
          parsed.status
        );
        res.json({ user });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/renew-card',
    requirePermission('READER_CARD_MANAGE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = renewCardSchema.parse(req.body ?? {});
        const user = userService.renewReaderCard(
          req.user!.userId,
          req.user!.role,
          idParamSchema.parse(req.params.id),
          parsed.days
        );
        res.json({ user });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/reset-password',
    requirePermission('USER_RESET_PASSWORD'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = resetPasswordSchema.parse(req.body);
        userService.resetPassword(
          req.user!.userId,
          req.user!.role,
          idParamSchema.parse(req.params.id),
          parsed.password
        );
        res.json({ ok: true, message: 'Đã đặt lại mật khẩu thành công.' });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
