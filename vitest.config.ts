import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/server/**/*.ts'],
      exclude: ['src/server/index.ts', 'src/server/repositories/sqlite/seedCli.ts', 'src/server/types/**'],
    },
  },
});
