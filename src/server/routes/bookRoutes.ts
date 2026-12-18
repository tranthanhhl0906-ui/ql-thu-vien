import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { BookService } from '../services/bookService.js';
import { renderBookCoverSvg } from '../domain/bookCoverSvg.js';
import { idParamSchema } from './validators.js';

const createCategorySchema = z.object({
  code: z.string().trim().min(2).max(12),
  name: z.string().trim().min(2),
  description: z.string().optional(),
});

const createBookSchema = z.object({
  isbn: z.string().min(5),
  title: z.string().min(2),
  author: z.string().min(2),
  publisher: z.string().optional(),
  publish_year: z.coerce.number().int().min(1900).max(2100),
  category_id: z.coerce.number().int().positive(),
  shelf_location: z.string().optional(),
  description: z.string().optional(),
  cover_color: z.string().optional(),
  cover_url: z.string().trim().max(500).optional(),
  cover_price: z.coerce.number().int().min(0).max(50_000_000).optional(),
  initial_copies: z.coerce.number().int().min(0).max(20).optional(),
});

const updateBookSchema = createBookSchema.partial().omit({ isbn: true, initial_copies: true });

const createCopySchema = z.object({
  barcode: z.string().trim().optional(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).optional(),
});

const updateCopySchema = z.object({
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']).optional(),
  status: z.enum(['AVAILABLE', 'LOST', 'DISPOSED']).optional(),
});

export function createBookRouter(
  bookService: BookService,
  authMiddleware: RequestHandler,
  getPublicHighlights?: () => unknown
): Router {
  const router = Router();

  router.get('/public-highlights', (_req, res) => {
    if (getPublicHighlights) {
      res.json(getPublicHighlights());
      return;
    }
    const books = bookService.searchBooks();
    const categories = bookService.listCategories();
    res.json({
      stats: {
        totalTitles: books.length,
        totalCopies: books.reduce((s, b) => s + Number(b.total_copies ?? 0), 0),
        availableCopies: books.reduce((s, b) => s + Number(b.available_copies ?? 0), 0),
        totalCategories: categories.length,
      },
      topBooks: [],
      rules: {
        default_loan_days: 14,
        max_active_loans: 5,
        renew_extra_days: 7,
        max_renew_count: 2,
        reservation_hold_days: 3,
      },
    });
  });

  router.get('/categories', (_req, res) => {
    res.json({ categories: bookService.listCategories() });
  });

  router.post(
    '/categories',
    authMiddleware,
    requirePermission('CATEGORY_CREATE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = createCategorySchema.parse(req.body);
        const category = bookService.createCategory(req.user!.userId, parsed);
        res.status(201).json({ category });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/copies/:copyId',
    authMiddleware,
    requirePermission('BOOK_COPY_MANAGE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = updateCopySchema.parse(req.body);
        const copy = bookService.updateCopy(req.user!.userId, idParamSchema.parse(req.params.copyId), parsed);
        res.json({ copy });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/', (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const categoryId = req.query.categoryId ? idParamSchema.parse(req.query.categoryId) : undefined;
      res.json({ books: bookService.searchBooks(q, categoryId) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/cover.svg', (req, res, next) => {
    try {
      const detail = bookService.getBookDetail(idParamSchema.parse(req.params.id));
      const svg = renderBookCoverSvg(detail.book);
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(svg);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', (req, res, next) => {
    try {
      const detail = bookService.getBookDetail(idParamSchema.parse(req.params.id));
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    authMiddleware,
    requirePermission('BOOK_CREATE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = createBookSchema.parse(req.body);
        const created = bookService.createBook(req.user!.userId, parsed);
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:id',
    authMiddleware,
    requirePermission('BOOK_UPDATE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = updateBookSchema.parse(req.body);
        const book = bookService.updateBook(req.user!.userId, idParamSchema.parse(req.params.id), parsed);
        res.json({ book });
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/:id',
    authMiddleware,
    requirePermission('BOOK_DELETE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        bookService.deleteBook(req.user!.userId, req.user!.role, idParamSchema.parse(req.params.id));
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/copies',
    authMiddleware,
    requirePermission('BOOK_COPY_MANAGE'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = createCopySchema.parse(req.body);
        const copy = bookService.addCopy(
          req.user!.userId,
          idParamSchema.parse(req.params.id),
          parsed.barcode,
          parsed.condition
        );
        res.status(201).json({ copy });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
