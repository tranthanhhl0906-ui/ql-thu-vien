import { RequestHandler, Router } from 'express';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { FineService } from '../services/fineService.js';
import { fineStatusSchema, idParamSchema, parseOptionalQuery } from './validators.js';

export function createFineRouter(fineService: FineService, authMiddleware: RequestHandler): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', (req: AuthenticatedRequest, res, next) => {
    try {
      const status = parseOptionalQuery(fineStatusSchema, req.query.status);
      const fines = fineService.listFines(req.user!.userId, req.user!.role, status);
      res.json({ fines });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/pay',
    requirePermission('FINE_COLLECT'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const fine = fineService.payOrWaiveFine(idParamSchema.parse(req.params.id), req.user!.userId, 'PAID');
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
        const fine = fineService.payOrWaiveFine(idParamSchema.parse(req.params.id), req.user!.userId, 'WAIVED');
        res.json({ fine });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
