import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { AuthService } from '../services/authService.js';

const loginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

export function createAuthRouter(authService: AuthService, authMiddleware: ReturnType<typeof import('../middleware/auth.js').authenticate>): Router {
  const router = Router();

  router.post('/login', (req, res, next) => {
    try {
      const parsed = loginSchema.parse(req.body);
      const result = authService.login(parsed.email, parsed.password);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', authMiddleware, (req: AuthenticatedRequest, res, next) => {
    try {
      const user = authService.getProfile(req.user!.userId);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
