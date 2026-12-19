import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Book (a bare /schedules) on a slow network: the page used to redirect to /schedules?date&direction, and a redirect
 * is a navigation hop with no loading boundary, so the page area stayed empty for seconds. Now the page renders the
 * canonical day at once (its loading skeleton shows while it loads) and fixes the address bar in place.
 */
async function sampleMain(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __frames: { t: number; empty: boolean }[] };
    w.__frames = [];
    const t0 = performance.now();
    const tick = () => {
      const main = document.getElementById('main')!;
      const kids = [...main.children].filter(c => c.tagName !== 'SCRIPT');
      w.__frames.push({ t: performance.now() - t0, empty: !kids.some(c => c.getBoundingClientRect().height > 0) });
      if (performance.now() - t0 < 30_000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

test('Book on Slow 3G: the page area is never empty, and the URL ends up canonical', async ({ page, context }) => {
  test.setTimeout(120_000);
  // Arrange: routes compiled (next dev), then on Trips with Chrome's "Slow 3G"
  for (const p of ['/schedules', '/bookings']) {
    await page.goto(p);
    await page.waitForLoadState('networkidle').catch(() => undefined);
  }
  await page.waitForTimeout(800);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 400,
    downloadThroughput: (400 * 1024) / 8,
    uploadThroughput: (400 * 1024) / 8,
  });
  await sampleMain(page);

  // Act: the Book tab (a bare /schedules)
  await page.locator('a[href="/schedules"]:visible').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/purchase tickets/i, { timeout: 60_000 });
  await expect(page).toHaveURL(new RegExp(`/schedules\\?date=${sgtDate(0)}&direction=WToJ`));

  // Assert: not one frame with an empty page area
  const frames = await page.evaluate(
    () => (window as unknown as { __frames: { t: number; empty: boolean }[] }).__frames,
  );
  expect(frames.length).toBeGreaterThan(10);
  expect(frames.filter(f => f.empty).map(f => Math.round(f.t))).toEqual([]);
});
