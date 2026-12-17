import { RequestHandler, Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { ReportService } from '../services/reportService.js';

export function createReportRouter(
  reportService: ReportService,
  authMiddleware: RequestHandler
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/summary', requireRole('LIBRARIAN', 'ADMIN'), (_req, res) => {
    res.json(reportService.getSummary());
  });

  return router;
}
