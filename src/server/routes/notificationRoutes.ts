import { RequestHandler, Router } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { NotificationService } from '../services/notificationService.js';

export function createNotificationRouter(
  notificationService: NotificationService,
  authMiddleware: RequestHandler
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', (req: AuthenticatedRequest, res) => {
    const result = notificationService.getForUser(req.user!.userId, req.user!.role);
    res.json(result);
  });

  return router;
}
