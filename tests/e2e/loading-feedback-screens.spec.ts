import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { pickDay } from './helpers';
import { slowZinc } from './loading-helpers';

/**
 * Before / after screenshots for the loading-feedback PR (docs/screens/loading-feedback/).
 *   LOADFB=before|after pnpm exec playwright test --project=screens tests/e2e/loading-feedback-screens.spec.ts
 * Desktop 1440x1000 and phone 390x844. Zinc is held for a few seconds so the in-flight state can be photographed.
 *   <phase>-<size>.png         a page navigation, caught mid-load
 *   button-<phase>-<size>.png  the passenger form Save button, caught mid-submit
 */
const phase = process.env.LOADFB;
test.skip(!phase, 'set LOADFB=before or LOADFB=after');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/loading-feedback';
type Size = { name: 'desktop' | 'phone'; width: number; height: number };
const sizes: Size[] = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
];

async function navigation(page: Page, size: Size) {
  await page.goto('/bookings'); // compile the target route first: next dev's first compile would otherwise hide the loader
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.goto('/schedules');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(600);
  await slowZinc(3500);
  await page.locator('a[href="/bookings"]:visible, a[href^="/bookings?"]:visible').first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${DIR}/${phase}-${size.name}.png`, animations: 'disabled' });
  await slowZinc(0);
}

async function button(page: Page, size: Size) {
  await page.goto('/passengers');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(600);
  await page.getByTestId('create-passenger').first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Full Name').fill('SCREEN SHOT PERSON');
  await dialog.getByLabel('Passport Number').fill('Z9988776');
  await dialog.getByRole('radio', { name: 'Male', exact: true }).click();
  const now = new Date();
  await pickDay(
    page,
    dialog.getByRole('button', { name: /Passport Expiry Date|Passport expiry date/ }),
    `15-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear() + 5}`,
  );
  await slowZinc(3500, '/api/v1/Passenger|/api/v1.0/Passenger');
  await dialog.getByTestId('submit-passenger').click();
  await page.waitForTimeout(500);
  await dialog.getByTestId('submit-passenger').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${DIR}/button-${phase}-${size.name}.png`, animations: 'disabled' });
  await slowZinc(0);
}

test(`loading feedback screens (${phase})`, async ({ page }) => {
  test.setTimeout(300_000);
  await mkdir(DIR, { recursive: true });
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    await navigation(page, s);
    await expect(page).toHaveURL(/\/bookings/);
    await button(page, s);
  }
});
