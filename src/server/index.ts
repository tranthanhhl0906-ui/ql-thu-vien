import path from 'node:path';
import { createApp } from './app.js';
import { SqliteAuditLogRepository } from './repositories/sqlite/auditRepo.js';
import { SqliteBookRepository } from './repositories/sqlite/bookRepo.js';
import { createDatabase } from './repositories/sqlite/db.js';
import { SqliteLoanRepository } from './repositories/sqlite/loanRepo.js';
import { SqliteReservationRepository } from './repositories/sqlite/reservationRepo.js';
import { seedDatabase } from './repositories/sqlite/seed.js';
import { SqliteUnitOfWork } from './repositories/sqlite/unitOfWork.js';
import { SqliteUserRepository } from './repositories/sqlite/userRepo.js';
import { ReservationService } from './services/reservationService.js';

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'database', 'qlthuvien.db');

const db = createDatabase(DB_PATH);
const seedResult = seedDatabase(db);
if (seedResult.seeded) {
  console.log('[QLThuVien] Đã khởi tạo dữ liệu mẫu vào SQLite.');
}

const startupReservations = new ReservationService(
  new SqliteBookRepository(db),
  new SqliteLoanRepository(db),
  new SqliteReservationRepository(db),
  new SqliteAuditLogRepository(db),
  new SqliteUnitOfWork(db),
  new SqliteUserRepository(db)
);
const expiredCount = startupReservations.expireStaleReservations();
if (expiredCount > 0) {
  console.log(`[QLThuVien] Đã tự động hết hạn ${expiredCount} phiếu đặt trước quá hạn.`);
}

const app = createApp(db);

app.listen(PORT, () => {
  console.log(`[QLThuVien] Máy chủ đang chạy tại http://localhost:${PORT}`);
});
