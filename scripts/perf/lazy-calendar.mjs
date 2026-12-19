#!/usr/bin/env node
/*
 * Production-build check for the lazy calendar (src/components/ui/date-picker.tsx), run by scripts/ci/perf.sh.
 * The E2E suite runs on `next dev`, which loads the calendar chunk with the page, so only a production bundle can
 * show the state a slow network creates: the picker opened while its calendar is still on the way.
 *   1. no calendar code before the page's `load` event (any script fetched after it is held back here);
 *   2. opened by keyboard meanwhile: the popover shows the placeholder and focus waits inside it;
 *   3. once the chunk arrives, focus lands on the chosen day and the keyboard picks a date.
 * Usage: node scripts/perf/lazy-calendar.mjs --base http://127.0.0.1:3200
 */
import { chromium, expect } from '@playwright/test';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { base: { type: 'string', default: 'http://127.0.0.1:3200' } } });

/** dd-MM-yyyy in Singapore, `days` from today (the app's URL date format). */
const sgtDate = days => {
  const d = new Date(Date.now() + days * 86_400_000);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', day: '2-digit', month: '2-digit', year: 'numeric' })
      .formatToParts(d)
      .map(x => [x.type, x.value]),
  );
  return `${p.day}-${p.month}-${p.year}`;
};

const browser = await chromium.launch(
  process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
);
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  let loaded = false;
  page.once('load', () => (loaded = true));
  const late = [];
  let release;
  const released = new Promise(resolve => (release = resolve));
  await page.route(/\/_next\/static\/chunks\/[^?]+\.js(\?|$)/, async route => {
    if (!loaded) return route.continue();
    late.push(route.request().url());
    await released;
    await route.continue();
  });

  await page.goto(`${values.base}/schedules?date=${sgtDate(3)}&direction=WToJ`, { waitUntil: 'load' });
  // the idle prefetch asks for the calendar after `load`: it is held
  await expect.poll(() => late.length, { timeout: 15_000, message: 'calendar fetched after load' }).toBeGreaterThan(0);

  const trigger = page.getByTestId('date-picker-trigger');
  const popover = page.locator('[data-slot=popover-content]');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(popover).toBeVisible();
  await expect(popover.locator('[data-slot=date-picker-panel-loading]:focus')).toHaveCount(1);
  await expect(popover.locator('[role=grid]')).toHaveCount(0);

  release();
  await expect(popover.locator('td[data-selected=true] button:focus')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`date=${sgtDate(4)}&direction=WToJ`));
  console.log(`lazy calendar OK (${late.length} script(s) fetched after load, held until the picker was open)`);
} finally {
  await browser.close();
}
