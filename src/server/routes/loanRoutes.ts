import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { LoanService } from '../services/loanService.js';
import { idParamSchema, isoDateSchema, loanStatusSchema, parseOptionalQuery } from './validators.js';

const issueLoanSchema = z.object({
  readerId: z.coerce.number().int().positive(),
  copyId: z.coerce.number().int().positive(),
  borrowDate: isoDateSchema.optional(),
  note: z.string().trim().max(300).optional(),
});

const returnLoanSchema = z.object({
  returnDate: isoDateSchema.optional(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).optional(),
  lost: z.boolean().optional(),
  damageCompensationPct: z.coerce.number().int().min(0).max(100).optional(),
});

const requestLoanSchema = z.object({
  bookId: z.coerce.number().int().positive(),
  note: z.string().trim().max(300).optional(),
});

const quickIssueSchema = z.object({
  readerIdentifier: z.string().trim().min(2, 'Vui lòng nhập mã thẻ hoặc username bạn đọc'),
  barcode: z.string().trim().min(3, 'Vui lòng nhập mã vạch bản sao'),
  borrowDate: isoDateSchema.optional(),
  note: z.string().trim().max(300).optional(),
});

const rejectSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export function createLoanRouter(loanService: LoanService, authMiddleware: RequestHandler): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/', (req: AuthenticatedRequest, res, next) => {
    try {
      const status = parseOptionalQuery(loanStatusSchema, req.query.status);
      const loans = loanService.listLoans(req.user!.userId, req.user!.role, status);
      res.json({ loans });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('LOAN_ISSUE'), (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = issueLoanSchema.parse(req.body);
      const loan = loanService.issueLoan(
        req.user!.userId,
        parsed.readerId,
        parsed.copyId,
        parsed.borrowDate,
        parsed.note
      );
      res.status(201).json({ loan });
    } catch (err) {
      next(err);
    }
  });

  router.get('/scan-return-preview', requirePermission('LOAN_RETURN'), (req, res, next) => {
    try {
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const returnDate = parseOptionalQuery(isoDateSchema, req.query.returnDate);
      const preview = loanService.previewReturnByScan(code, returnDate);
      res.json(preview);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/quick-issue',
    requirePermission('LOAN_ISSUE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = quickIssueSchema.parse(req.body);
        const loan = loanService.quickIssueByCodes(
          req.user!.userId,
          parsed.readerIdentifier,
          parsed.barcode,
          parsed.borrowDate,
          parsed.note
        );
        res.status(201).json({ loan });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/request',
    requirePermission('LOAN_REQUEST_ONLINE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = requestLoanSchema.parse(req.body);
        const loan = loanService.requestLoan(
          req.user!.userId,
          parsed.bookId,
          undefined,
          parsed.note
        );
        res.status(201).json({ loan });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/approve',
    requirePermission('LOAN_ISSUE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const loan = loanService.approveLoanRequest(idParamSchema.parse(req.params.id), req.user!.userId);
        res.json({ loan });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/:id/reject', (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = rejectSchema.parse(req.body ?? {});
      const loan = loanService.rejectLoanRequest(
        idParamSchema.parse(req.params.id),
        req.user!.userId,
        req.user!.role,
        parsed.reason ?? ''
      );
      res.json({ loan });
    } catch (err) {
      next(err);
    }
  });

  // Ngày gia hạn luôn do máy chủ quyết định (không nhận "today" từ client để tránh vượt kiểm tra quá hạn)
  router.post('/:id/renew', (req: AuthenticatedRequest, res, next) => {
    try {
      const loan = loanService.renewLoan(
        idParamSchema.parse(req.params.id),
        req.user!.userId,
        req.user!.role
      );
      res.json({ loan });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/return-preview', requirePermission('LOAN_RETURN'), (req, res, next) => {
    try {
      const returnDate = parseOptionalQuery(isoDateSchema, req.query.returnDate);
      const preview = loanService.previewReturn(idParamSchema.parse(req.params.id), returnDate);
      res.json(preview);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/return',
    requirePermission('LOAN_RETURN'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = returnLoanSchema.parse(req.body ?? {});
        const result = loanService.returnLoan(
          idParamSchema.parse(req.params.id),
          req.user!.userId,
          parsed.returnDate,
          parsed.condition,
          parsed.lost,
          parsed.damageCompensationPct
        );
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
