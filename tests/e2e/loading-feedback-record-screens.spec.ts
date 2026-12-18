import { expect, type Page } from '@playwright/test';
import { mkdir, rename } from 'node:fs/promises';
import { test } from './coverage';
import { pickDay } from './helpers';
import { slowZinc } from './loading-helpers';

/**
 * Phone recordings (webm) for the loading-feedback PR, with motion ON so the seal moves:
 *   LOADFB_RECORD=1 pnpm exec playwright test --project=screens tests/e2e/loading-feedback-record-screens.spec.ts
 * Writes docs/screens/loading-feedback/video-<clip>-phone.webm at 390x844. Zinc is held 2.5s so the wait is visible.
 */
test.skip(!process.env.LOADFB_RECORD, 'set LOADFB_RECORD=1');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/loading-feedback';
type Clip = { name: string; path: string; run: (page: Page) => Promise<void> };

const CLIPS: Clip[] = [
  {
    name: 'navigation',
    path: '/schedules',
    run: async p => {
      await p.goto('/bookings'); // compile the target first, so the clip shows the real loader, not a dev compile
      await p.waitForLoadState('networkidle').catch(() => undefined);
      await p.goto('/schedules');
      await p.waitForLoadState('networkidle').catch(() => undefined);
      await p.waitForTimeout(800);
      await slowZinc(2500);
      await p.locator('a[href^="/bookings?"]:visible, a[href="/bookings"]:visible').first().tap();
      await p.waitForTimeout(3600);
      await slowZinc(0);
    },
  },
  {
    name: 'button',
    path: '/passengers',
    run: async p => {
      await p.getByTestId('create-passenger').first().tap();
      const dialog = p.getByRole('dialog');
      await dialog.getByLabel('Full Name').fill('CLIP PERSON');
      await dialog.getByLabel('Passport Number').fill('Q1122334');
      await dialog.getByRole('radio', { name: 'Female', exact: true }).tap();
      const now = new Date();
      await pickDay(
        p,
        dialog.getByRole('button', { name: /Passport Expiry Date|Passport expiry date/ }),
        `15-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear() + 5}`,
      );
      await slowZinc(2500, '/api/v1/Passenger|/api/v1.0/Passenger');
      await dialog.getByTestId('submit-passenger').tap();
      await expect(dialog).toBeHidden({ timeout: 10_000 });
      await slowZinc(0);
      // tidy the shared mock
      const card = p.getByTestId('passenger-card').filter({ hasText: 'CLIP PERSON' });
      await card.getByTestId('delete-passenger').tap();
      await p.getByRole('dialog').getByRole('textbox').fill('CLIP PERSON');
      await p.getByRole('dialog').getByTestId('confirm-delete-passenger').tap();
      await expect(card).toHaveCount(0);
    },
  },
];

test('record loading feedback on a phone', async ({ browser }) => {
  test.setTimeout(300_000);
  await mkdir(DIR, { recursive: true });
  for (const clip of CLIPS) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'no-preference',
      locale: 'en-SG',
      timezoneId: 'Asia/Singapore',
      recordVideo: { dir: `${DIR}/tmp`, size: { width: 390, height: 844 } },
    });
    const page = await context.newPage();
    await page.goto(clip.path);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(800);
    await clip.run(page);
    const video = page.video();
    await context.close();
    if (video) await rename(await video.path(), `${DIR}/video-${clip.name}-phone.webm`);
  }
});
