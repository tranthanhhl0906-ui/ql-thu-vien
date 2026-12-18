import { createApp } from './app.js';
import { DEFAULT_DB_PATH } from './paths.js';
import { SqliteAuditLogRepository } from './repositories/sqlite/auditRepo.js';
import { SqliteBookRepository } from './repositories/sqlite/bookRepo.js';
import { createDatabase } from './repositories/sqlite/db.js';
import { SqliteLoanRepository } from './repositories/sqlite/loanRepo.js';
import { SqliteReservationRepository } from './repositories/sqlite/reservationRepo.js';
import { seedDatabase } from './repositories/sqlite/seed.js';
import { SqliteUnitOfWork } from './repositories/sqlite/unitOfWork.js';
import { SqliteUserRepository } from './repositories/sqlite/userRepo.js';
import { ReservationService } from './services/reservationService.js';

// Nạp biến môi trường từ file .env (nếu có) — Node.js >= 21.7 hỗ trợ sẵn, không cần dotenv
try {
  process.loadEnvFile();
} catch {
  // Không có file .env: dùng biến môi trường của hệ thống
}

if (!process.env.JWT_SECRET?.trim()) {
  console.warn(
    '[QLThuVien] CẢNH BÁO: chưa cấu hình JWT_SECRET (xem .env.example). Đang dùng khóa ngẫu nhiên tạm thời — ' +
      'mọi phiên đăng nhập sẽ mất hiệu lực khi khởi động lại máy chủ.'
  );
}

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DB_PATH = process.env.DB_PATH || DEFAULT_DB_PATH;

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

app.listen(PORT, HOST, () => {
  console.log(`[QLThuVien] Máy chủ đang chạy tại http://${HOST}:${PORT}`);
});
