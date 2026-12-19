import { test as base } from '@playwright/test';
import { CoverageReport, type CoverageReportOptions } from 'monocart-coverage-reports';
import { RUN_ENV, runDir } from '../support/coverage-run';

/**
 * The e2e tier's own coverage, as LCOV at reports/e2e/lcov.info (never merged
 * with reports/unit). Chromium V8 coverage of the app's client chunks is
 * collected per test through the normal `pnpm test:e2e` / `task test:e2e`
 * entry points. Each run accumulates in its own dir (tests/support/coverage-run.ts) and
 * global-teardown.ts publishes only the finished report. Files are the
 * served Next chunks (hashed names under Turbopack), not src/ files: the dev
 * server's source maps cannot be mapped back reliably.
 * Opt out with PW_COVERAGE=0.
 */
export const coverageEnabled = process.env.PW_COVERAGE !== '0';

/** Options for one run: accumulates and generates inside that run's own directory. */
export const coverageOptions = (runId: string): CoverageReportOptions => ({
  name: 'argon e2e coverage',
  outputDir: runDir(runId),
  reports: ['lcovonly', 'text-summary'],
  entryFilter: entry => entry.url.includes('/_next/static/chunks/'),
  // Drop the host:port prefix so the same chunk has one name on every run.
  sourcePath: filePath => filePath.replace(/^localhost-\d+\//, ''),
});

export const test = base.extend<{ v8Coverage: void; routeHoldSettled: void }>({
  /**
   * A page screenshot waits for the page-loader hold to end (src/lib/route-hold.ts: up to ~400ms after a page
   * arrives, the arrived page waits unseen under the loader), so a shot shows the page, not its loader.
   */
  routeHoldSettled: [
    async ({ page }, use) => {
      const shoot = page.screenshot.bind(page);
      page.screenshot = async options => {
        await page
          .waitForFunction(() => !document.querySelector('[data-route-hold-layer][data-holding]'), null, {
            timeout: 2000,
          })
          .catch(() => undefined);
        return shoot(options);
      };
      await use();
    },
    { auto: true },
  ],
  v8Coverage: [
    async ({ page, browserName }, use) => {
      const active = coverageEnabled && browserName === 'chromium';
      if (active) await page.coverage.startJSCoverage({ resetOnNavigation: false });
      await use();
      if (!active) return;
      const entries = await page.coverage.stopJSCoverage();
      const runId = process.env[RUN_ENV];
      if (!runId) throw new Error(`${RUN_ENV} is not set; global setup did not run`);
      await new CoverageReport(coverageOptions(runId)).add(entries);
    },
    { auto: true },
  ],
});
