import express, { Express, NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ZodError } from 'zod';
import { AppError } from './domain/errors.js';
import { authenticate } from './middleware/auth.js';
import { SqliteAuditLogRepository } from './repositories/sqlite/auditRepo.js';
import { SqliteBookRepository } from './repositories/sqlite/bookRepo.js';
import { SqliteFineRepository } from './repositories/sqlite/fineRepo.js';
import { SqliteLoanRepository } from './repositories/sqlite/loanRepo.js';
import { SqliteReservationRepository } from './repositories/sqlite/reservationRepo.js';
import { SqliteSettingsRepository } from './repositories/sqlite/settingsRepo.js';
import { SqliteUnitOfWork } from './repositories/sqlite/unitOfWork.js';
import { SqliteUserRepository } from './repositories/sqlite/userRepo.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createBookRouter } from './routes/bookRoutes.js';
import { createFineRouter } from './routes/fineRoutes.js';
import { createLoanRouter } from './routes/loanRoutes.js';
import { createNotificationRouter } from './routes/notificationRoutes.js';
import { createReportRouter } from './routes/reportRoutes.js';
import { createReservationRouter } from './routes/reservationRoutes.js';
import { createSettingsRouter } from './routes/settingsRoutes.js';
import { createUserRouter } from './routes/userRoutes.js';
import { AuthService } from './services/authService.js';
import { BookService } from './services/bookService.js';
import { FineService } from './services/fineService.js';
import { LoanService } from './services/loanService.js';
import { NotificationService } from './services/notificationService.js';
import { ReportService } from './services/reportService.js';
import { ReservationService } from './services/reservationService.js';
import { SettingsService } from './services/settingsService.js';
import { UserService } from './services/userService.js';

export function createApp(
  db: DatabaseSync,
  jwtSecret: string = process.env.JWT_SECRET || 'qlthuvien-cse1531-secret-key'
): Express {
  const app = express();
  app.use(express.json());

  // Tầng Repository (Che giấu chi tiết CSDL theo nguyên lý Parnas)
  const userRepo = new SqliteUserRepository(db);
  const bookRepo = new SqliteBookRepository(db);
  const loanRepo = new SqliteLoanRepository(db);
  const reservationRepo = new SqliteReservationRepository(db);
  const fineRepo = new SqliteFineRepository(db);
  const auditRepo = new SqliteAuditLogRepository(db);
  const settingsRepo = new SqliteSettingsRepository(db);
  const uow = new SqliteUnitOfWork(db);

  // Tầng Service (Nghiệp vụ thuần túy)
  const settingsService = new SettingsService(settingsRepo, auditRepo, uow, {
    userRepo,
    bookRepo,
    loanRepo,
    reservationRepo,
    fineRepo,
  });
  const authService = new AuthService(userRepo, jwtSecret, auditRepo, uow);
  const bookService = new BookService(bookRepo, auditRepo, uow);
  const loanService = new LoanService(
    userRepo,
    bookRepo,
    loanRepo,
    reservationRepo,
    fineRepo,
    auditRepo,
    uow,
    settingsService
  );
  const reservationService = new ReservationService(
    bookRepo,
    loanRepo,
    reservationRepo,
    auditRepo,
    uow,
    userRepo,
    settingsService
  );
  const fineService = new FineService(fineRepo, auditRepo);
  const userService = new UserService(userRepo, auditRepo);
  const reportService = new ReportService(bookRepo, loanRepo, reservationRepo, fineRepo, auditRepo);
  const notificationService = new NotificationService(
    userRepo,
    loanRepo,
    reservationRepo,
    fineRepo,
    settingsService
  );

  const authMiddleware = authenticate(jwtSecret, userRepo);

  // Hết hạn đặt trước lười (lazy expiration) trước khi xử lý các request API
  app.use('/api', (_req, _res, next) => {
    try {
      reservationService.expireStaleReservations();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'QLThuVien', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRouter(authService, authMiddleware));
  app.use(
    '/api/books',
    createBookRouter(bookService, authMiddleware, () => {
      const summary = reportService.getSummary();
      const policy = settingsService.getPolicySettings();
      return {
        stats: {
          totalTitles: summary.kpis.totalTitles,
          totalCopies: summary.kpis.totalCopies,
          availableCopies: summary.kpis.availableCopies,
          totalCategories: summary.categoryStats.length,
        },
        topBooks: summary.topBooks,
        rules: {
          default_loan_days: policy.default_loan_days,
          max_active_loans: policy.max_active_loans,
          renew_extra_days: policy.renew_extra_days,
          max_renew_count: policy.max_renew_count,
          reservation_hold_days: policy.reservation_hold_days,
        },
      };
    })
  );
  app.use('/api/loans', createLoanRouter(loanService, authMiddleware));
  app.use('/api/reservations', createReservationRouter(reservationService, authMiddleware));
  app.use('/api/fines', createFineRouter(fineService, authMiddleware));
  app.use('/api/users', createUserRouter(userService, authMiddleware));
  app.use('/api/reports', createReportRouter(reportService, authMiddleware));
  app.use('/api/settings', createSettingsRouter(settingsService, authMiddleware));
  app.use('/api/notifications', createNotificationRouter(notificationService, authMiddleware));

  // Phục vụ giao diện React đã build (khi chạy `npm run build` && `npm start`)
  const clientDistPath = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  // Error handler tập trung
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({
        error: err.errors.map((e) => e.message).join('; ') || 'Dữ liệu đầu vào không hợp lệ.',
      });
      return;
    }
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      res.status(409).json({ error: 'Dữ liệu bị trùng khóa duy nhất trong hệ thống.' });
      return;
    }
    console.error('Unhandled API Error:', err);
    res.status(500).json({ error: 'Lỗi hệ thống nội bộ.' });
  });

  return app;
}
