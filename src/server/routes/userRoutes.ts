import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import { UserRole } from '../repositories/interfaces.js';
import { UserService } from '../services/userService.js';

const createUserSchema = z.object({
  member_code: z.string().min(3),
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['READER', 'LIBRARIAN', 'ADMIN']),
  phone: z.string().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'LOCKED']),
});

export function createUserRouter(userService: UserService, authMiddleware: RequestHandler): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', requireRole('LIBRARIAN', 'ADMIN'), (req, res) => {
    const role = req.query.role as UserRole | undefined;
    res.json({ users: userService.listUsers(role) });
  });

  router.post('/', requireRole('ADMIN'), (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = createUserSchema.parse(req.body);
      const user = userService.createUser(req.user!.userId, req.user!.role, parsed);
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/status', requireRole('ADMIN'), (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = updateStatusSchema.parse(req.body);
      const user = userService.updateStatus(
        req.user!.userId,
        req.user!.role,
        Number(req.params.id),
        parsed.status
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
