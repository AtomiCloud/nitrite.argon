import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Before/after screenshots of the travel-direction control (docs/screens/direction-picker/): the landing hero
 * search and /schedules, both directions, all three languages, phones first.
 *   SHOT_PHASE=before|after pnpm exec playwright test --project=screens tests/e2e/direction-picker.screens.spec.ts
 * "before" reverses the route with the old swap button, "after" with the other segment of the new picker. Phones are
 * shot at 2x so the words stay legible when the picture is scaled down in the PR. Every shot uses the test's own page:
 * its goto and its screenshot wait for the page loader's hold, so no picture shows a loader.
 */
const phase = process.env.SHOT_PHASE;
test.skip(!phase, 'set SHOT_PHASE=before|after');

const DIR = 'docs/screens/direction-picker';
const date = sgtDate(3);
type Locale = 'en' | 'ms' | 'zh';

async function open(page: Page, baseURL: string | undefined, path: string, locale: Locale = 'en') {
  await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  if (path === '/') {
    // the hero painting is in a reserved box; wait for its pixels like the layout tests do
    await page
      .locator('[data-scene="hero"]:visible img')
      .first()
      .evaluate((el: HTMLImageElement) => el.decode());
  }
}

const buy = (page: Page) => page.locator('[data-testid=slot]').first().getByRole('link', { name: /buy/i });

/**
 * Reverse the route. BEFORE: the icon-only swap button. AFTER: the second segment of the picker (JB Sentral to
 * Woodlands CIQ).
 */
async function reverse(page: Page, path: string) {
  if (path !== '/') {
    // Purchase Tickets loads a list; wait for the one asked for by the address
    await expect(buy(page)).toHaveAttribute('href', /direction=WToJ/);
  }
  // A tap only works once React has attached, so it is repeated until the page has answered. The old button swaps
  // both ways, so it is pressed only while the page still shows the first route.
  await expect(async () => {
    if (phase === 'before') {
      const stillFirstRoute =
        path === '/'
          ? !/^JB/.test(await page.getByTestId('hero-from').innerText())
          : !/direction=JToW/.test(page.url());
      if (stillFirstRoute) await page.getByRole('button', { name: /swap/i }).first().click();
    } else {
      // imported here, not at the top: the "before" shots run on main, where this helper does not exist yet
      const { pickRadio } = await import('./helpers');
      await pickRadio(page.getByRole('radiogroup', { name: 'Travel direction' }).getByRole('radio').nth(1));
    }
    // answered: before, the ticket's From is JB Sentral; after, the JB segment is raised. Purchase Tickets also
    // takes the other route's address.
    if (path === '/') {
      await expect(
        phase === 'before'
          ? page.getByTestId('hero-from')
          : page.getByTestId('direction-picker').getByRole('radio').nth(1),
      ).toHaveText(/^JB/, { timeout: 1500 });
    } else {
      await expect(page).toHaveURL(/direction=JToW/, { timeout: 1500 });
    }
  }).toPass({ timeout: 15_000 });
  if (path !== '/') {
    // the other list has landed before the picture is taken: Buy links follow the route that is on screen
    await expect(buy(page)).toHaveAttribute('href', /direction=JToW/);
  }
}

const SIZES = [
  { name: 'phone', width: 390, height: 844, scale: 2 },
  { name: 'small phone', width: 320, height: 640, scale: 2 },
  { name: 'desktop', width: 1440, height: 1000, scale: 1 },
] as const;

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale });
    for (const where of ['hero', 'schedules'] as const) {
      const path = where === 'hero' ? '/' : `/schedules?date=${date}&direction=WToJ`;
      const ready = (page: Page) =>
        where === 'hero'
          ? expect(page.getByTestId('hero-search')).toBeVisible()
          : expect(page.locator('[data-testid=slot]').first()).toBeVisible();
      const shoot = async (
        page: Page,
        baseURL: string | undefined,
        file: string,
        { locale = 'en', reversed = false }: { locale?: Locale; reversed?: boolean } = {},
      ) => {
        await mkdir(DIR, { recursive: true });
        await open(page, baseURL, path, locale);
        await ready(page);
        if (reversed) await reverse(page, path);
        await page.screenshot({ path: `${DIR}/${phase}-${where}-${file}.png` });
      };

      /** [test name, file name, options] */
      const shots: [string, string, { locale?: Locale; reversed?: boolean }?][] =
        size.name === 'phone'
          ? [
              [size.name, 'phone'],
              ['phone, the other way', 'phone-reversed', { reversed: true }],
              ['phone ms', 'phone-ms', { locale: 'ms' }],
              ['phone zh', 'phone-zh', { locale: 'zh' }],
            ]
          : size.name === 'small phone'
            ? [['small phone, the other way', 'phone-320x640-reversed', { reversed: true }]]
            : [['desktop', 'desktop']];
      for (const [name, file, options] of shots) {
        test(`${where} ${phase} ${name}`, async ({ page, baseURL }) => {
          await shoot(page, baseURL, file, options);
        });
      }
    }
  });
}
