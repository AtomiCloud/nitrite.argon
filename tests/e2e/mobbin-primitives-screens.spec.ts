import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Before / after screenshots for the "polish ui primitives" PR (docs/screens/mobbin-primitives/<change>/).
 *   MBPRIM=before|after [MBPRIM_ONLY=buttons,fields] pnpm exec playwright test --project=screens tests/e2e/mobbin-primitives-screens.spec.ts
 * Desktop 1440x1000 and phone 390x844. Gallery shots crop one section of /ui-gallery (AUTH_MOCK only).
 */
const phase = process.env.MBPRIM;
test.skip(!phase, 'set MBPRIM=before or MBPRIM=after');
const only = process.env.MBPRIM_ONLY?.split(',');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/mobbin-primitives';
const date = sgtDate(3);

type Size = { name: 'desktop' | 'phone'; width: number; height: number };
const sizes: Size[] = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
];

type Shot = {
  name: string;
  path: string;
  /** crop to one element instead of the viewport */
  section?: string;
  act?: (page: Page, size: Size) => Promise<void>;
};

/** Tab onto an element so :focus-visible shows (a plain .focus() after a click does not). */
async function tabTo(page: Page, selector: string) {
  const el = page.locator(selector).first();
  await el.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(el).toBeFocused();
}

const SHOTS: Shot[] = [
  { name: 'buttons', path: '/ui-gallery', section: '#g-buttons' },
  { name: 'buttons-focus', path: '/ui-gallery', section: '#g-buttons', act: p => tabTo(p, '#g-buttons button') },
  { name: 'fields', path: '/ui-gallery', section: '#g-fields' },
  {
    name: 'select-open',
    path: '/ui-gallery',
    act: async p => {
      await p.locator('#g-select').scrollIntoViewIfNeeded();
      await p.locator('#g-select').click();
    },
  },
  { name: 'passenger-dialog', path: '/passengers', act: p => p.getByTestId('create-passenger').first().click() },
  { name: 'segments', path: '/ui-gallery', section: '#g-segments' },
  {
    name: 'account-menu',
    path: '/bookings',
    act: async (p, size) => {
      if (size.name === 'phone') await p.getByRole('navigation').getByRole('button').last().click();
      else await p.locator('header').getByRole('button').last().click();
    },
  },
  { name: 'badges', path: '/ui-gallery', section: '#g-badges' },
  { name: 'bookings-rows', path: '/bookings' },
  {
    name: 'date-picker',
    path: `/schedules?date=${date}&direction=WToJ`,
    act: p => p.getByTestId('date-picker-trigger').first().click(),
  },
  {
    name: 'date-picker-field',
    path: '/ui-gallery',
    act: async p => {
      await p.locator('[data-slot=date-picker-trigger]').first().scrollIntoViewIfNeeded();
      await p.locator('[data-slot=date-picker-trigger]').first().click();
    },
  },
];

test(`mobbin primitives screens (${phase})`, async ({ page }) => {
  test.setTimeout(900_000);
  await mkdir(DIR, { recursive: true });
  const problems: string[] = [];
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const shot of SHOTS.filter(x => !only || only.includes(x.name))) {
      try {
        await page.goto(shot.path);
        await expect(page.locator('main, body').first()).toBeVisible();
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await page.waitForTimeout(600); // let React hydrate before clicking
        // fixed bottom bars (tab bar) would be stamped over a section crop
        if (shot.section) await page.addStyleTag({ content: '.fixed.bottom-0 { display: none !important; }' });
        if (shot.act) await shot.act(page, s);
        await page.waitForTimeout(400);
        await mkdir(`${DIR}/${shot.name}`, { recursive: true });
        const path = `${DIR}/${shot.name}/${phase}-${s.name}.png`;
        if (shot.section) await page.locator(shot.section).screenshot({ path, animations: 'disabled' });
        else await page.screenshot({ path, animations: 'disabled' });
      } catch (e) {
        problems.push(`${s.name} ${shot.name}: ${(e as Error).message.split('\n')[0]}`);
      }
    }
  }
  expect(problems).toEqual([]);
});
