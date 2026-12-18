import { type Browser, type Page } from '@playwright/test';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { test } from './coverage';

/**
 * Micro-interaction recordings for the "navigation and feedback" PR (docs/screens/mobbin-nav/*.webm), with motion ON:
 *   MBNAV_RECORD=1 pnpm exec playwright test --project=screens tests/e2e/mobbin-nav-record-screens.spec.ts
 *   MBNAV_RECORD=1 AUTH_MOCK_ROLES=admin,owner ...   (the toast clips)
 */
test.skip(!process.env.MBNAV_RECORD, 'set MBNAV_RECORD=1');
test.use({ contextOptions: { reducedMotion: 'no-preference' } });
const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
const admin = roles.includes('admin') && roles.includes('owner');

const OUT = 'docs/screens/mobbin-nav';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 1000 };
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function record(
  browser: Browser,
  baseURL: string,
  name: string,
  size: { width: number; height: number },
  act: (page: Page) => Promise<void>,
) {
  const dir = `test-results/mbnav-video-${name}`;
  await rm(dir, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    reducedMotion: 'no-preference',
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
    hasTouch: size.width < 768,
    recordVideo: { dir, size },
  });
  const page = await context.newPage();
  await act(page);
  await context.close();
  const [file] = await readdir(dir);
  await rename(`${dir}/${file}`, `${OUT}/${name}.webm`);
}

async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(800);
}

/** Drag the sheet grabber down by `dy` px over `ms` ms, with the pointer visibly following. */
async function drag(page: Page, dy: number, ms: number) {
  const h = (await page.locator('[data-slot=sheet-handle]').boundingBox())!;
  const x = h.x + h.width / 2;
  const y = h.y + 10;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x, y + (dy * i) / steps);
    await page.waitForTimeout(ms / steps);
  }
  await page.mouse.up();
}

test('record sheet, account and toast clips', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  if (admin) {
    await record(browser, baseURL!, 'toast-phone', PHONE, async page => {
      await ready(page, '/costs');
      const toggle = page.locator('[data-testid=policy-toggle]:visible').first();
      await toggle.click();
      await page.waitForTimeout(3500);
      await toggle.click();
      await page.waitForTimeout(2500);
    });
    await record(browser, baseURL!, 'toast-desktop', DESKTOP, async page => {
      await ready(page, '/costs');
      const toggle = page.locator('[data-testid=policy-toggle]:visible').first();
      await toggle.click();
      await page.waitForTimeout(3500);
      await toggle.click();
      await page.waitForTimeout(2500);
    });
    return;
  }
  await record(browser, baseURL!, 'sheet-drag-phone', PHONE, async page => {
    await ready(page, '/passengers');
    await page.getByTestId('create-passenger').first().click();
    await page.waitForTimeout(1200);
    await drag(page, 40, 900); // too short and slow: springs back
    await page.waitForTimeout(900);
    await drag(page, 180, 450); // far enough: slides out
    await page.waitForTimeout(1200);
  });
  await record(browser, baseURL!, 'sheet-close-phone', PHONE, async page => {
    await ready(page, `/bookings/${booking(1)}`);
    await page.getByTestId('cancel-booking').first().click();
    await page.waitForTimeout(1500);
    await page.locator('[data-slot=dialog-close]').tap();
    await page.waitForTimeout(1200);
  });
  await record(browser, baseURL!, 'dialog-desktop', DESKTOP, async page => {
    await ready(page, '/passengers');
    await page.getByTestId('create-passenger').first().click();
    await page.waitForTimeout(1200);
    await page.locator('[data-slot=dialog-close]').click();
    await page.waitForTimeout(1000);
  });
  await record(browser, baseURL!, 'account-phone', PHONE, async page => {
    await ready(page, '/bookings');
    const tabs = page.locator('nav[class*="fixed"]');
    await tabs.getByRole('link', { name: 'Wallet' }).tap();
    await page.waitForTimeout(1500);
    await tabs.getByRole('button').tap();
    await page.waitForTimeout(1400);
    await page.locator('[data-slot=sheet-content]').getByRole('button', { name: 'Close' }).tap();
    await page.waitForTimeout(1000);
  });
});
