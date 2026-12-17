import type { Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * Screenshots for the marketing-consent PR (docs/screens/marketing-consent/).
 *   CONSENT_SHOTS=before|after pnpm exec playwright test --project=screens tests/e2e/marketing-consent.screens.spec.ts
 * Register (username free, both required boxes ticked) and the profile page, desktop 1440x1000 and phone 390x844.
 * `after` also shoots the optional box ticked, the Optional panel on its own (the expanded note) and, as crops of the Marketing
 * section, the switch saved on (with its date) and the failed save rolled back with its inline error. Motion stays off.
 * Chinese needs a Han font at the OS level on this host: FONTCONFIG_FILE=$(bun tests/support/capture-fonts.ts) (see that file).
 */
const phase = process.env.CONSENT_SHOTS;
test.skip(!phase, 'set CONSENT_SHOTS=before|after');

const OUT = 'docs/screens/marketing-consent';
const SIZES = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

/** The Next dev badge and the fixed bottom tab bar are chrome, not the page: keep them out of full-page shots and crops. */
async function hideChrome(page: Page) {
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await page.evaluate(() =>
    document.querySelectorAll('body *').forEach(el => {
      if (getComputedStyle(el).position === 'fixed') (el as HTMLElement).style.visibility = 'hidden';
    }),
  );
}

for (const size of SIZES) {
  test.describe(`${phase} ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });

    test('register', async ({ page, baseURL }) => {
      await mkdir(OUT, { recursive: true });
      await page.context().addCookies([{ name: 'ss-mock-user', value: 'mock-new-user', url: baseURL! }]);
      await page.goto('/register');
      await page.getByLabel('Username').fill(`seal-${size.name}`);
      await page.getByText('Username has not been taken').waitFor();
      await page.getByRole('checkbox', { name: /terms and conditions/i }).click();
      await page.getByRole('checkbox', { name: /privacy policy/i }).click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/${phase}-${size.name}.png`, fullPage: true });
      if (phase === 'after') {
        await page.getByRole('checkbox', { name: /marketing/i }).click();
        await page.waitForTimeout(250);
        await page.screenshot({ path: `${OUT}/after-ticked-${size.name}.png`, fullPage: true });
        await page.getByTestId('marketing-consent').screenshot({ path: `${OUT}/after-optional-box-${size.name}.png` });
      }
    });

    test('profile', async ({ page }) => {
      await mkdir(OUT, { recursive: true });
      await page.goto('/profile');
      await page.getByRole('heading', { level: 1, name: 'Profile' }).waitFor();
      await hideChrome(page);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${phase}-profile-${size.name}.png`, fullPage: true });
      if (phase !== 'after') return;

      // saved on: the switch, the "Last changed" date and the stored-on-your-account note
      await page.request.post(`${ZINC_URL}/__mock/account/reset`);
      const section = page.getByTestId('profile-marketing');
      const sw = page.getByRole('switch', { name: 'Marketing from DurianCloud and its network' });
      await sw.click();
      await section.getByText(/Last changed/).waitFor();
      await page.waitForTimeout(400);
      await section.screenshot({ path: `${OUT}/after-saved-${size.name}.png` });

      // rollback: zinc refuses the save, the switch goes back and the error is inline under it
      await page.request.post(`${ZINC_URL}/__mock/account/reset`);
      await page.reload();
      await hideChrome(page);
      await page.request.post(`${ZINC_URL}/__mock/account/fail-marketing`, { data: { status: 500 } });
      await sw.click();
      await page.getByTestId('marketing-consent-error').waitFor();
      await page.waitForTimeout(400);
      await section.screenshot({ path: `${OUT}/after-error-${size.name}.png` });
      await page.request.post(`${ZINC_URL}/__mock/account/reset`);
    });
  });
}
