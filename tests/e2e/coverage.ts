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
   * The page-loader hold stays ON in tests (src/lib/route-hold.ts: a page placeholder stays at least ~400ms, and the
   * arrived page waits unseen under it). So that a test starts from the page it asked for, not its loader:
   *  - a page screenshot waits for the hold to end, so a shot shows the page;
   *  - `page.goto` (unless `waitUntil: 'commit'`, which a test of the loader itself uses) also waits for the page
   *    placeholder to give way and the hold to end, so a slow runner cannot measure or press a page that is still
   *    arriving (a press then would end the hold and move the layout under the test's earlier reading).
   * Both give up after a few seconds rather than fail, so a page that keeps a loader on purpose is left to its test.
   */
  routeHoldSettled: [
    async ({ page }, use) => {
      const settled = (timeout: number) =>
        page
          .waitForFunction(
            () =>
              !document.querySelector(
                '[data-route-hold-layer][data-holding], #main [data-testid="loading-seal"], [data-testid="seal-loader"]',
              ),
            null,
            { timeout },
          )
          .catch(() => undefined);
      const shoot = page.screenshot.bind(page);
      page.screenshot = async options => {
        await page
          .waitForFunction(() => !document.querySelector('[data-route-hold-layer][data-holding]'), null, {
            timeout: 2000,
          })
          .catch(() => undefined);
        return shoot(options);
      };
      const goto = page.goto.bind(page);
      page.goto = async (url, options) => {
        const response = await goto(url, options);
        if (options?.waitUntil !== 'commit') await settled(3000);
        return response;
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
