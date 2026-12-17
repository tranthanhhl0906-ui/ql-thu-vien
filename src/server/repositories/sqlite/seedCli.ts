import path from 'node:path';
import { createDatabase } from './db.js';
import { seedDatabase } from './seed.js';

const dbPath = path.resolve(process.cwd(), 'database', 'qlthuvien.db');
const forceReset = process.argv.includes('--reset');

const db = createDatabase(dbPath);
const result = seedDatabase(db, forceReset);
db.close();

console.log(
  result.seeded
    ? `Đã nạp dữ liệu mẫu thành công vào ${dbPath}`
    : `CSDL ${dbPath} đã có dữ liệu (dùng --reset để nạp lại).`
);
