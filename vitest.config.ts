import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.ts', 'tests/mock-zinc/**/*.test.ts', 'tests/support/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      // one coverage file per test tier: unit lives in reports/unit
      reportsDirectory: 'reports/unit',
      reporter: ['text-summary', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/lib/api/core/**'],
    },
  },
});
