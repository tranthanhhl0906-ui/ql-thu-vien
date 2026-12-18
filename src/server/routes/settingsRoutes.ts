import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { SettingsService } from '../services/settingsService.js';

const updateSettingsSchema = z.object({
  max_active_loans: z.coerce.number().int().min(1).max(30).optional(),
  default_loan_days: z.coerce.number().int().min(1).max(120).optional(),
  renew_extra_days: z.coerce.number().int().min(1).max(60).optional(),
  max_renew_count: z.coerce.number().int().min(0).max(10).optional(),
  reservation_hold_days: z.coerce.number().int().min(1).max(30).optional(),
  fine_tier1_rate: z.coerce.number().int().min(0).max(500_000).optional(),
  fine_tier2_rate: z.coerce.number().int().min(0).max(500_000).optional(),
  fine_tier3_rate: z.coerce.number().int().min(0).max(500_000).optional(),
  max_fine_cap: z.coerce.number().int().min(0).max(5_000_000).optional(),
  lost_compensation_pct: z.coerce.number().int().min(0).max(200).optional(),
});

export function createSettingsRouter(
  settingsService: SettingsService,
  authMiddleware: RequestHandler
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', (_req, res) => {
    res.json({ settings: settingsService.getPolicySettings() });
  });

  router.put(
    '/',
    requirePermission('SYSTEM_SETTINGS_MANAGE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = updateSettingsSchema.parse(req.body);
        const settings = settingsService.updatePolicySettings(
          req.user!.userId,
          req.user!.role,
          parsed
        );
        res.json({ settings });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/backup',
    requirePermission('SYSTEM_BACKUP'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const backup = settingsService.exportBackup(req.user!.userId, req.user!.role);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="qlthuvien-backup.json"');
        res.json(backup);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/restore',
    requirePermission('SYSTEM_BACKUP'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const result = settingsService.restoreBackup(req.user!.userId, req.user!.role, req.body);
        res.json({
          ok: true,
          ...result,
          message:
            'Khôi phục dữ liệu thành công. Mọi phiên đăng nhập đã bị thu hồi, vui lòng đăng nhập lại.',
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
