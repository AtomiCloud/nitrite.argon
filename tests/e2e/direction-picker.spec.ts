import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './coverage';
import { isHydrated, pickRadio, sgtDate } from './helpers';

/**
 * The travel-direction control of the booking search (the landing hero search and Purchase Tickets): BunnyBooker's
 * two-route toggle in place of the icon-only swap button. Both routes are written out and the chosen one is raised,
 * so it is obvious which way you travel without decoding a button or re-reading a From/To pair.
 */

/** A route is named by the words on it, so a name must match them exactly. */
const EXACT = { exact: true } as const;
const TO_JB = 'Woodlands to JB';
const TO_WOODLANDS = 'JB to Woodlands';
/** [locale, the words on each route, the full route each one is described by] */
const WORDING = {
  ms: {
    toJb: 'Woodlands ke JB',
    toWoodlands: 'JB ke Woodlands',
    toJbRoute: 'Woodlands ke JB Sentral',
    toWoodlandsRoute: 'JB Sentral ke Woodlands',
  },
  zh: {
    toJb: '兀兰前往新山',
    toWoodlands: '新山前往兀兰',
    toJbRoute: '兀兰前往新山中央车站',
    toWoodlandsRoute: '新山中央车站前往兀兰',
  },
} as const;

const group = (page: Page) => page.getByTestId('direction-picker');
const toJb = (page: Page) => group(page).getByRole('radio', { name: TO_JB, ...EXACT });
const toWoodlands = (page: Page) => group(page).getByRole('radio', { name: TO_WOODLANDS, ...EXACT });
const buy = (page: Page) => page.locator('[data-testid=slot]').first().getByRole('link', { name: /buy/i });

/** The box of the words inside an element (a Range), not the element's box: that one could be wider than the words. */
const words = (radio: Locator) =>
  radio.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return {
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      lines: new Set([...range.getClientRects()].map(c => c.top)).size,
    };
  });
/** Whether the keyboard focus is inside the element. */
const inside = (locator: Locator) => locator.evaluate(el => el.contains(document.activeElement));

const date = sgtDate(3);
const departures = (page: Page) => page.getByRole('list', { name: 'Choose a departure' });
/** The count line above the departures: "Loading…" while a new list loads, then how many departures there are. */
const countLine = (page: Page) => page.locator('h2 ~ p[aria-live="polite"]');
const loading = (page: Page) => countLine(page).filter({ hasText: 'Loading…' });
const count = (page: Page) => countLine(page).filter({ hasText: /departures/ });
/** The last day of the date strip: the control right before the departures list. */
const lastDay = (page: Page) => page.getByRole('radiogroup', { name: 'Travel date' }).getByRole('radio').last();
/** The page has finished answering the last choice (Purchase Tickets loads a new list; the hero keeps its state). */
const settled = async (page: Page) => {
  if (await departures(page).count()) await expect(departures(page)).not.toHaveAttribute('aria-busy', 'true');
};
/** The two searches that ask for a direction: the landing hero (state only) and Purchase Tickets (a new page loads). */
const PAGES: { where: string; path: string; ready: (page: Page) => Promise<void> }[] = [
  {
    where: 'the landing hero search',
    path: '/',
    ready: async page => {
      await expect(page.getByTestId('hero-search')).toBeVisible();
    },
  },
  {
    where: 'Purchase Tickets',
    path: `/schedules?date=${date}&direction=WToJ`,
    ready: async page => {
      await expect(page.locator('[data-testid=slot]').first()).toBeVisible();
    },
  },
];
for (const { where, path, ready } of PAGES) {
  test.describe(`direction on ${where}`, () => {
    test('offers both routes in words, Singapore to JB chosen first, with no swap button', async ({ page }) => {
      // Arrange
      await page.goto(path);
      await ready(page);
      // Assert: one radiogroup named for what it chooses; each route is written out
      await expect(group(page)).toHaveAccessibleName('Travel direction');
      await expect(group(page).getByRole('radio')).toHaveCount(2);
      await expect(toJb(page)).toBeChecked();
      await expect(toJb(page)).toHaveText(TO_JB);
      await expect(toWoodlands(page)).not.toBeChecked();
      await expect(toWoodlands(page)).toHaveText(TO_WOODLANDS);
      // a route is named by its own words (a voice-control user says what is on screen); the full route describes it
      await expect(toJb(page)).toHaveAccessibleDescription('Woodlands to JB Sentral');
      await expect(toWoodlands(page)).toHaveAccessibleDescription('JB Sentral to Woodlands');
      await expect(page.getByRole('button', { name: /swap/i })).toHaveCount(0);
    });

    test('one tap on the other route picks it, and a tap on the chosen route keeps it', async ({ page }) => {
      // Arrange
      await page.goto(path);
      await ready(page);
      // Act (the page paints before React attaches, so the first tap is repeated until the control answers)
      await pickRadio(toWoodlands(page));
      // Assert
      await expect(toJb(page)).not.toBeChecked();
      // Act: Radix reports "nothing selected" for a second tap on the chosen route; a direction must stay chosen
      await toWoodlands(page).click();
      await expect(toWoodlands(page)).toBeChecked();
      await expect(group(page).getByRole('radio', { checked: true })).toHaveCount(1);
      await toJb(page).click();
      await expect(toJb(page)).toBeChecked();
    });

    test('arrow keys move to the other route and check it', async ({ page }) => {
      // Arrange
      await page.goto(path);
      await ready(page);
      await toJb(page).focus();
      await expect.poll(() => isHydrated(toJb(page))).toBe(true); // keys do nothing before React attaches
      // Act / Assert: every arrow key goes to the other route (two routes, so they wrap)
      for (const [key, landsOn] of [
        ['ArrowRight', toWoodlands],
        ['ArrowLeft', toJb],
        ['ArrowDown', toWoodlands],
        ['ArrowUp', toJb],
      ] as const) {
        await page.keyboard.press(key);
        await expect(landsOn(page)).toBeChecked();
        await expect(landsOn(page)).toBeFocused();
      }
    });

    test('Tab stops on the control once, and Enter or Space on the chosen route keeps it', async ({ page }) => {
      // Arrange: the keyboard is on the chosen route
      await page.goto(path);
      await ready(page);
      await toJb(page).focus();
      await expect.poll(() => isHydrated(toJb(page))).toBe(true); // keys do nothing before React attaches
      // Assert: the chosen route is the control's one Tab stop: Tab leaves the control, Shift+Tab comes back
      await page.keyboard.press('Tab');
      await expect.poll(() => inside(group(page))).toBe(false);
      await page.keyboard.press('Shift+Tab');
      await expect(toJb(page)).toBeFocused();
      // Act / Assert: Enter and Space on the chosen route keep it (a direction is always chosen)
      for (const key of ['Enter', 'Space']) {
        await page.keyboard.press(key);
        await expect(toJb(page)).toBeChecked();
        await expect(group(page).getByRole('radio', { checked: true })).toHaveCount(1);
      }
    });

    for (const locale of ['ms', 'zh'] as const) {
      const w = WORDING[locale];
      test(`says both routes in ${locale}, on screen, in their names and in their descriptions`, async ({
        page,
        baseURL,
      }) => {
        // Arrange
        await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
        await page.goto(path);
        await ready(page);
        // Assert
        await expect(group(page).getByRole('radio', { name: w.toJb, ...EXACT })).toHaveText(w.toJb);
        await expect(group(page).getByRole('radio', { name: w.toWoodlands, ...EXACT })).toHaveText(w.toWoodlands);
        await expect(group(page).getByRole('radio', { name: w.toJb, ...EXACT })).toHaveAccessibleDescription(
          w.toJbRoute,
        );
        await expect(group(page).getByRole('radio', { name: w.toWoodlands, ...EXACT })).toHaveAccessibleDescription(
          w.toWoodlandsRoute,
        );
      });
    }

    for (const locale of ['en', 'ms'] as const) {
      test(`320px phone ${locale}: each route stays on one line inside its own segment, both ways`, async ({
        page,
        baseURL,
      }) => {
        // Arrange: the narrowest phone, and the longest labels (Malay)
        await page.setViewportSize({ width: 320, height: 640 });
        await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
        await page.goto(path);
        await ready(page);
        for (const [name, index] of [
          ['to JB', 0],
          ['to Woodlands', 1],
        ] as const) {
          // Act (by position: the page may not be in English)
          await pickRadio(group(page).getByRole('radio').nth(index));
          await settled(page);
          // Assert
          for (const radio of await group(page).getByRole('radio').all()) {
            const box = (await radio.boundingBox())!;
            const text = await words(radio);
            const label = `${locale} ${name}`;
            expect(text.lines, label).toBe(1);
            expect(box.height, label).toBeGreaterThanOrEqual(48); // a full tap target
            expect(text.x, label).toBeGreaterThanOrEqual(box.x + 6); // inside its own segment, clear of the raised edge
            expect(text.x + text.width, label).toBeLessThanOrEqual(box.x + box.width - 6);
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        }
      });
    }
  });
}

test.describe('direction on Purchase Tickets', () => {
  test('a link for the other direction opens with that route checked', async ({ page }) => {
    // Arrange / Act
    await page.goto(`/schedules?date=${date}&direction=JToW`);
    // Assert
    await expect(toWoodlands(page)).toBeChecked();
    await expect(toJb(page)).not.toBeChecked();
  });

  test('while the other direction loads, the control shows the new route and the old list cannot be bought from', async ({
    page,
  }) => {
    // Arrange: a list loaded for Woodlands to JB
    await page.goto(`/schedules?date=${date}&direction=WToJ`);
    await expect(page.locator('[data-testid=slot]').first()).toBeVisible();
    await expect(buy(page)).toHaveAttribute('href', /direction=WToJ&time=/);
    let release!: () => void;
    const held = new Promise<void>(resolve => (release = resolve));
    await page.route(/\/schedules\?.*direction=JToW/, async route => {
      await held;
      await route.continue();
    });
    try {
      // Act: pick JB to Woodlands while its page is still loading
      await pickRadio(toWoodlands(page));
      // Assert: the choice answers at once, the list is busy, and no Buy link pairs an old time with the new route
      await expect(toWoodlands(page)).toBeChecked();
      await expect(departures(page)).toHaveAttribute('aria-busy', 'true');
      await expect(buy(page)).toHaveAttribute('href', /direction=WToJ&time=/);
      // Assert: the old rows are hidden from assistive technology, so the count line says the list is loading
      await expect(loading(page)).toBeVisible();
      // Assert: the keyboard cannot buy from the old list either: Tab skips it
      await lastDay(page).focus();
      await page.keyboard.press('Tab');
      expect(await inside(departures(page))).toBe(false);
      // Act: the new page lands
      release();
      // Assert: links follow the route that is on screen, and the count line speaks again
      await expect(page).toHaveURL(/direction=JToW/);
      await expect(departures(page)).not.toHaveAttribute('aria-busy', 'true');
      await expect(buy(page)).toHaveAttribute('href', /direction=JToW&time=/);
      await expect(loading(page)).toHaveCount(0);
      await expect(count(page)).toBeVisible();
      // Assert: the new list takes the keyboard again
      await lastDay(page).focus();
      await page.keyboard.press('Tab');
      expect(await inside(departures(page))).toBe(true);
    } finally {
      release();
      await page.unrouteAll({ behavior: 'wait' });
    }
  });
});
