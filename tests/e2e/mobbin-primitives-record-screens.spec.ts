import { expect, type Page } from '@playwright/test';
import { mkdir, rename } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Short phone recordings (webm) of the primitives' micro-interactions, for the PR:
 *   MBPRIM_RECORD=1 pnpm exec playwright test --project=screens tests/e2e/mobbin-primitives-record-screens.spec.ts
 * Writes docs/screens/mobbin-primitives/recordings/<name>.webm at 390x844.
 */
test.skip(!process.env.MBPRIM_RECORD, 'set MBPRIM_RECORD=1');
test.use({ actionTimeout: 15_000 });

/** MBPRIM_REC_DIR / MBPRIM_REC_ONLY (comma list) re-record only some clips somewhere else */
const DIR = process.env.MBPRIM_REC_DIR ?? 'docs/screens/mobbin-primitives/recordings';
const only = process.env.MBPRIM_REC_ONLY?.split(',');
const date = sgtDate(3);

type Clip = { name: string; path: string; run: (page: Page) => Promise<void> };

const CLIPS: Clip[] = [
  {
    name: 'copy-button',
    path: '/ui-gallery',
    run: async p => {
      await p.getByTestId('g-copy').scrollIntoViewIfNeeded();
      await p.waitForTimeout(600);
      await p.getByRole('button', { name: 'Copy ticket number' }).tap();
      await expect(p.getByTestId('g-copy').getByRole('status')).toHaveText('Copied');
      await p.waitForTimeout(2600);
    },
  },
  {
    name: 'button-loading',
    path: '/ui-gallery',
    run: async p => {
      await p.getByTestId('g-load').scrollIntoViewIfNeeded();
      await p.waitForTimeout(600);
      await p.getByTestId('g-load').tap();
      await p.waitForTimeout(1500);
      await p.getByTestId('g-load-reset').tap();
      await p.waitForTimeout(900);
    },
  },
  {
    name: 'copy-failed',
    path: '/ui-gallery',
    run: async p => {
      await p.getByTestId('g-copy').scrollIntoViewIfNeeded();
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
        document.execCommand = () => false;
      });
      await p.waitForTimeout(600);
      await p.getByRole('button', { name: 'Copy ticket number' }).tap();
      await expect(p.getByTestId('g-copy').getByRole('status')).not.toHaveText('');
      await p.waitForTimeout(2400);
    },
  },
  {
    name: 'segmented-thumb',
    path: '/ui-gallery',
    run: async p => {
      const group = p.getByTestId('g-segments');
      await group.scrollIntoViewIfNeeded();
      await p.waitForTimeout(600);
      await group.getByRole('radio', { name: 'F', exact: true }).tap();
      await p.waitForTimeout(900);
      await group.getByRole('radio', { name: 'M', exact: true }).tap();
      await p.waitForTimeout(900);
      await p.getByTestId('g-tabs').getByRole('tab', { name: 'Pending' }).tap();
      await p.waitForTimeout(900);
    },
  },
  {
    name: 'date-picker',
    path: `/schedules?date=${date}&direction=WToJ`,
    run: async p => {
      await p.waitForTimeout(600);
      await p.getByTestId('date-picker-trigger').first().tap();
      await p.waitForTimeout(1400);
      await p.locator('[data-slot=popover-content] td:not([data-outside]) button:not([disabled])').nth(4).tap();
      await p.waitForTimeout(1200);
    },
  },
  {
    name: 'field-focus',
    path: '/ui-gallery',
    run: async p => {
      await p.locator('#g-name').scrollIntoViewIfNeeded();
      await p.waitForTimeout(600);
      await p.locator('#g-name').tap();
      await p.waitForTimeout(900);
      await p.locator('#g-passport').tap();
      await p.waitForTimeout(900);
      await p.locator('#g-select').tap();
      await p.waitForTimeout(1200);
    },
  },
];

test('record primitives micro-interactions on a phone', async ({ browser }) => {
  test.setTimeout(300_000);
  await mkdir(DIR, { recursive: true });
  for (const clip of CLIPS.filter(c => !only || only.includes(c.name))) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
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
    if (video) await rename(await video.path(), `${DIR}/${clip.name}.webm`);
  }
});
