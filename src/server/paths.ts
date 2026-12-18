import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Thư mục gốc dự án, tính từ vị trí file mã nguồn (không phụ thuộc thư mục đang chạy lệnh).
 * src/server/paths.ts -> ../../
 */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const SCHEMA_PATH = path.join(PROJECT_ROOT, 'database', 'schema.sql');
export const DEFAULT_DB_PATH = path.join(PROJECT_ROOT, 'database', 'qlthuvien.db');
export const CLIENT_DIST_PATH = path.join(PROJECT_ROOT, 'dist', 'client');
