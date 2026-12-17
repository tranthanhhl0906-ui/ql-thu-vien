import path from 'node:path';
import { createApp } from './app.js';
import { createDatabase } from './repositories/sqlite/db.js';
import { seedDatabase } from './repositories/sqlite/seed.js';

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'database', 'qlthuvien.db');

const db = createDatabase(DB_PATH);
const seedResult = seedDatabase(db);
if (seedResult.seeded) {
  console.log('[QLThuVien] Đã khởi tạo dữ liệu mẫu vào SQLite.');
}

const app = createApp(db);

app.listen(PORT, () => {
  console.log(`[QLThuVien] Máy chủ đang chạy tại http://localhost:${PORT}`);
});
