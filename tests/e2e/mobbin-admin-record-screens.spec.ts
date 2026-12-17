import { expect, type Browser } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';

/**
 * Short recordings (webm) of the admin-tables micro-interactions, for the PR:
 *   MOBBIN_ADMIN_RECORD=1 AUTH_MOCK_ROLES=admin,owner pnpm exec playwright test --project=screens tests/e2e/mobbin-admin-record-screens.spec.ts
 * Written to docs/screens/mobbin-admin/<name>-<size>.webm.
 */
test.skip(!process.env.MOBBIN_ADMIN_RECORD, 'set MOBBIN_ADMIN_RECORD=1');
const DIR = 'docs/screens/mobbin-admin';

async function record(
  browser: Browser,
  name: string,
  size: { name: string; width: number; height: number },
  steps: (page: import('@playwright/test').Page) => Promise<void>,
) {
  await mkdir(DIR, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    recordVideo: { dir: `test-results/rec-${name}-${size.name}`, size: { width: size.width, height: size.height } },
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
  });
  const page = await context.newPage();
  await steps(page);
  const video = page.video();
  await context.close();
  await video?.saveAs(`${DIR}/${name}-${size.name}.webm`);
}

const phone = { name: 'phone', width: 390, height: 844 };
const desktop = { name: 'desktop', width: 1440, height: 1000 };

test('record: range chip appears and is removed with one tap (phone)', async ({ browser }) => {
  test.setTimeout(120_000);
  await record(browser, 'range-chip', phone, async page => {
    await page.goto('/pnl?from=01-11-2026&to=30-11-2026');
    const chip = page.getByTestId('filter-chip');
    await expect(chip).toBeVisible();
    await page.waitForTimeout(1500);
    await chip.click();
    await expect(page.getByTestId('filter-chip')).toHaveCount(0);
    await page.waitForTimeout(1500);
  });
});

test('record: the column header stays under the app header (desktop)', async ({ browser }) => {
  test.setTimeout(120_000);
  await record(browser, 'sticky-header', desktop, async page => {
    await page.goto('/bookings');
    await expect(page.getByTestId('booking-card').first()).toBeVisible();
    await page.waitForTimeout(1000);
    for (const y of [300, 700, 1100, 1500]) {
      await page.evaluate(top => window.scrollTo({ top, behavior: 'smooth' }), y);
      await page.waitForTimeout(900);
    }
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
    await page.waitForTimeout(1500);
  });
});

test('record: the pager in the footer steps to page 2 (phone)', async ({ browser }) => {
  test.setTimeout(120_000);
  await record(browser, 'pager-footer', phone, async page => {
    await page.goto('/bookings');
    const footer = page.locator('[data-slot=list-footer]');
    await footer.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    await footer.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(/page=2/);
    await page.waitForTimeout(1500);
  });
});
