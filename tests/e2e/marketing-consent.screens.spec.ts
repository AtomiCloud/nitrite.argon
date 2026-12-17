import { mkdir } from 'node:fs/promises';
import { test } from './coverage';

/**
 * Screenshots for the marketing-consent PR (docs/screens/marketing-consent/).
 *   CONSENT_SHOTS=before|after pnpm exec playwright test --project=screens tests/e2e/marketing-consent.screens.spec.ts
 * Register (username free, both required boxes ticked) and the profile page, desktop 1440x1000 and phone 390x844.
 * `after` also shoots the optional box ticked and the profile switch turned on. Motion stays off (config default).
 */
const phase = process.env.CONSENT_SHOTS;
test.skip(!phase, 'set CONSENT_SHOTS=before|after');

const OUT = 'docs/screens/marketing-consent';
const SIZES = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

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
      }
    });

    test('profile', async ({ page }) => {
      await mkdir(OUT, { recursive: true });
      await page.goto('/profile');
      await page.getByRole('heading', { level: 1, name: 'Profile' }).waitFor();
      // the Next dev overlay badge is dev chrome, not part of the page
      await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
      // the fixed bottom tab bar would be burnt into a full-page shot, over the content: hide it
      await page.evaluate(() =>
        document.querySelectorAll('body *').forEach(el => {
          if (getComputedStyle(el).position === 'fixed') (el as HTMLElement).style.visibility = 'hidden';
        }),
      );
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${phase}-profile-${size.name}.png`, fullPage: true });
    });
  });
}
