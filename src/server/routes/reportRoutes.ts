import { RequestHandler, Router } from 'express';
import { requirePermission } from '../middleware/auth.js';
import { ReportService } from '../services/reportService.js';

export function createReportRouter(
  reportService: ReportService,
  authMiddleware: RequestHandler
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/summary', requirePermission('DASHBOARD_VIEW'), (_req, res) => {
    res.json(reportService.getSummary());
  });

  return router;
}
