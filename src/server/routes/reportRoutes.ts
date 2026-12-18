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

  router.get('/export-csv', requirePermission('REPORT_EXPORT'), (_req, res) => {
    const csv = reportService.exportCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bao-cao-thu-vien.csv"');
    res.send(csv);
  });

  return router;
}
