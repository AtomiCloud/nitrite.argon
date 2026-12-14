import { test as base } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The e2e tier's own coverage output: raw Chromium V8 JS coverage, one JSON
 * file per test under reports/e2e/. It is never merged with reports/unit.
 * Opt in with PW_COVERAGE=1 (scripts/ci/e2e.sh does); a no-op otherwise.
 */
const enabled = process.env.PW_COVERAGE === '1';
const outDir = join(process.cwd(), 'reports', 'e2e');

export const test = base.extend<{ v8Coverage: void }>({
  v8Coverage: [
    async ({ page, browserName }, use, testInfo) => {
      const active = enabled && browserName === 'chromium';
      if (active) await page.coverage.startJSCoverage({ resetOnNavigation: false });
      await use();
      if (!active) return;
      const entries = await page.coverage.stopJSCoverage();
      mkdirSync(outDir, { recursive: true });
      const name = `${testInfo.project.name}-${testInfo.testId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      writeFileSync(join(outDir, `${name}.json`), JSON.stringify({ test: testInfo.titlePath, entries }));
    },
    { auto: true },
  ],
});
