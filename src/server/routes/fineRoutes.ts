import { RequestHandler, Router } from 'express';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { FineStatus } from '../repositories/interfaces.js';
import { FineService } from '../services/fineService.js';

export function createFineRouter(fineService: FineService, authMiddleware: RequestHandler): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', (req: AuthenticatedRequest, res) => {
    const status = req.query.status as FineStatus | undefined;
    const fines = fineService.listFines(req.user!.userId, req.user!.role, status);
    res.json({ fines });
  });

  router.post(
    '/:id/pay',
    requirePermission('FINE_COLLECT'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const fine = fineService.payOrWaiveFine(Number(req.params.id), req.user!.userId, 'PAID');
        res.json({ fine });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/waive',
    requirePermission('FINE_WAIVE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const fine = fineService.payOrWaiveFine(Number(req.params.id), req.user!.userId, 'WAIVED');
        res.json({ fine });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
