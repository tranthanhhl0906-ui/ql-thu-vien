import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import { BookService } from '../services/bookService.js';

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
  initial_copies: z.coerce.number().int().min(0).max(20).optional(),
});

const updateBookSchema = createBookSchema.partial().omit({ isbn: true, initial_copies: true });

const createCopySchema = z.object({
  barcode: z.string().trim().optional(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED', 'LOST']).optional(),
});

export function createBookRouter(bookService: BookService, authMiddleware: RequestHandler): Router {
  const router = Router();

  router.get('/categories', (_req, res) => {
    res.json({ categories: bookService.listCategories() });
  });

  router.get('/', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    res.json({ books: bookService.searchBooks(q, categoryId) });
  });

  router.get('/:id', (req, res, next) => {
    try {
      const detail = bookService.getBookDetail(Number(req.params.id));
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    authMiddleware,
    requireRole('LIBRARIAN', 'ADMIN'),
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
    requireRole('LIBRARIAN', 'ADMIN'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = updateBookSchema.parse(req.body);
        const book = bookService.updateBook(req.user!.userId, Number(req.params.id), parsed);
        res.json({ book });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/copies',
    authMiddleware,
    requireRole('LIBRARIAN', 'ADMIN'),
    (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = createCopySchema.parse(req.body);
        const copy = bookService.addCopy(
          req.user!.userId,
          Number(req.params.id),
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
