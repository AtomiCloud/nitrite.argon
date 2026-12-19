import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './coverage';
import { isHydrated, pickRadio, sgtDate } from './helpers';

/**
 * The travel-direction control of the booking search (the landing hero search and Purchase Tickets): BunnyBooker's
 * two-route toggle in place of the icon-only swap button. Both routes are written out and the chosen one is raised,
 * so it is obvious which way you travel without decoding a button or re-reading a From/To pair.
 */

const TO_JB = 'Woodlands to JB Sentral';
const TO_WOODLANDS = 'JB Sentral to Woodlands';
/** [locale, what the segments say, what assistive technology reads] */
const WORDING = {
  ms: {
    toJb: 'Woodlands ke JB',
    toWoodlands: 'JB ke Woodlands',
    toJbName: 'Woodlands ke JB Sentral',
    toWoodlandsName: 'JB Sentral ke Woodlands',
  },
  zh: {
    toJb: '兀兰前往新山',
    toWoodlands: '新山前往兀兰',
    toJbName: '兀兰前往新山中央车站',
    toWoodlandsName: '新山中央车站前往兀兰',
  },
} as const;

const group = (page: Page) => page.getByTestId('direction-picker');
const toJb = (page: Page) => group(page).getByRole('radio', { name: TO_JB });
const toWoodlands = (page: Page) => group(page).getByRole('radio', { name: TO_WOODLANDS });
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

const date = sgtDate(3);
const departures = (page: Page) => page.getByRole('list', { name: 'Choose a departure' });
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
      await expect(toJb(page)).toHaveText('Woodlands to JB');
      await expect(toWoodlands(page)).not.toBeChecked();
      await expect(toWoodlands(page)).toHaveText('JB to Woodlands');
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

    for (const locale of ['ms', 'zh'] as const) {
      const w = WORDING[locale];
      test(`says both routes in ${locale}, on screen and to assistive technology`, async ({ page, baseURL }) => {
        // Arrange
        await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
        await page.goto(path);
        await ready(page);
        // Assert
        await expect(group(page).getByRole('radio', { name: w.toJbName })).toHaveText(w.toJb);
        await expect(group(page).getByRole('radio', { name: w.toWoodlandsName })).toHaveText(w.toWoodlands);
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
          // Act (by position: the page is not in English)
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

  test('while the other direction loads, the control shows the new route and Buy links keep the loaded one', async ({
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
      await toWoodlands(page).click();
      // Assert: the choice answers at once, the list is busy, and no Buy link pairs an old time with the new route
      await expect(toWoodlands(page)).toBeChecked();
      await expect(page.getByRole('list', { name: 'Choose a departure' })).toHaveAttribute('aria-busy', 'true');
      await expect(buy(page)).toHaveAttribute('href', /direction=WToJ&time=/);
      // Act: the new page lands
      release();
      // Assert: links follow the route that is on screen
      await expect(page).toHaveURL(/direction=JToW/);
      await expect(page.getByRole('list', { name: 'Choose a departure' })).not.toHaveAttribute('aria-busy', 'true');
      await expect(buy(page)).toHaveAttribute('href', /direction=JToW&time=/);
    } finally {
      release();
      await page.unrouteAll({ behavior: 'wait' });
    }
  });
});
