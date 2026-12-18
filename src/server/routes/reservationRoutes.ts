import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { ReservationService } from '../services/reservationService.js';
import { idParamSchema } from './validators.js';

const createReservationSchema = z.object({
  bookId: z.coerce.number().int().positive(),
});

export function createReservationRouter(
  reservationService: ReservationService,
  authMiddleware: RequestHandler
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', (req: AuthenticatedRequest, res) => {
    const reservations = reservationService.listReservations(req.user!.userId, req.user!.role);
    res.json({ reservations });
  });

  router.post('/', requirePermission('RESERVATION_CREATE'), (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = createReservationSchema.parse(req.body);
      const reservation = reservationService.createReservation(req.user!.userId, parsed.bookId);
      res.status(201).json({ reservation });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/cancel', (req: AuthenticatedRequest, res, next) => {
    try {
      const reservation = reservationService.cancelReservation(
        idParamSchema.parse(req.params.id),
        req.user!.userId,
        req.user!.role
      );
      res.json({ reservation });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
