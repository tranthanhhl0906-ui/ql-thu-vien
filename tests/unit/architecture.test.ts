import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function listTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push(full);
    }
  }
  return files;
}

describe('Kiến trúc Parnas — Tầng Domain & Services độc lập hoàn toàn với SQLite', () => {
  it('không có file nào trong src/server/domain hoặc src/server/services import/require sqlite', () => {
    const root = process.cwd();
    const targetDirs = [
      path.join(root, 'src', 'server', 'domain'),
      path.join(root, 'src', 'server', 'services'),
    ];
    const files = targetDirs.flatMap(listTsFiles);
    expect(files.length).toBeGreaterThan(0);

    const importLineRegex = /^\s*(?:import\b.*|.*require\s*\(.*\))/gm;
    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const importLines = content.match(importLineRegex) ?? [];
      for (const line of importLines) {
        expect(
          /sqlite|node:sqlite|repositories\/sqlite/i.test(line),
          `Phát hiện phụ thuộc SQLite trong ${path.relative(root, filePath)}: ${line}`
        ).toBe(false);
      }
    }
  });
});
