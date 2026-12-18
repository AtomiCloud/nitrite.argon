import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './coverage';
import { sgtDate } from './helpers';

/**
 * Row-based lists (BunnyBooker's single-column lists): on desktop the rows of a
 * list line up in columns under a header; on phones they collapse with no
 * sideways scroll and the actions stay reachable.
 */
const ADMIN = (process.env.AUTH_MOCK_ROLES ?? '').split(',').includes('admin');

async function lefts(rows: Locator, cell: (row: Locator) => Locator): Promise<number[]> {
  const xs: number[] = [];
  for (let i = 0; i < Math.min(await rows.count(), 4); i++) {
    const box = await cell(rows.nth(i)).boundingBox();
    if (box) xs.push(Math.round(box.x));
  }
  return xs;
}

async function noSidewaysScroll(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

test('trips list: one row per trip, columns line up on desktop and collapse on phones', async ({ page, isMobile }) => {
  // arrange
  await page.goto('/bookings');
  const list = page.getByTestId('booking-list');
  const rows = list.getByTestId('booking-card');
  await expect(rows.first()).toBeVisible();

  // act
  const overflow = await noSidewaysScroll(page);
  const header = page.locator('[aria-hidden=true]', { hasText: 'Passenger' }).first();

  // assert
  expect(overflow).toBeLessThanOrEqual(0);
  if (isMobile) {
    await expect(header).toBeHidden();
  } else {
    await expect(header).toBeVisible();
    // the departure time of every row starts at the same x
    const timeLefts = await lefts(rows, r => r.locator('[data-row-link]'));
    expect(new Set(timeLefts).size).toBe(1);
  }
});

test('trips list: the whole row opens the trip', async ({ page }) => {
  test.skip(ADMIN, 'admin rows link the passenger to the user instead');
  // arrange
  await page.goto('/bookings');
  const row = page.getByTestId('booking-card').first();
  const id = await row.getAttribute('data-booking-id');

  // act: click the row's padding, not the time link itself
  await row.click({ position: { x: 6, y: 6 } });

  // assert
  await expect(page).toHaveURL(new RegExp(`/bookings/${id}$`));
});

test('passengers list: aligned rows, edit and delete on every row', async ({ page, isMobile }) => {
  // arrange
  await page.goto('/passengers');
  const rows = page.getByTestId('passenger-list').getByTestId('passenger-card');
  await expect(rows.first()).toBeVisible();

  // act
  const count = await rows.count();
  // staff see another user's passenger masked; editing it would save the mask, so it waits for a reveal
  const masked = await rows.filter({ has: page.locator('[data-pii=masked]') }).count();
  const editButtons = page.getByTestId('passenger-list').getByRole('button', { name: /^Edit / });
  const overflow = await noSidewaysScroll(page);

  // assert
  await expect(editButtons).toHaveCount(count - masked);
  expect(overflow).toBeLessThanOrEqual(0);
  if (!isMobile) {
    const nameLefts = await lefts(rows, r => r.locator('.font-display').first());
    expect(new Set(nameLefts).size).toBe(1);
  }
});

test('departures: every row keeps its price and Buy in view', async ({ page }) => {
  // arrange
  await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
  const slots = page.locator('[data-testid=slot]');
  await expect(slots.first()).toBeVisible();

  // act
  const width = page.viewportSize()!.width;
  const buy = slots.first().getByRole('link', { name: /buy/i });
  const box = await buy.boundingBox();

  // assert
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  expect(await noSidewaysScroll(page)).toBeLessThanOrEqual(0);
});

test.describe('list footer and sticky header', () => {
  test('the count and the pager sit inside the frame, under the last row', async ({ page }) => {
    // arrange
    await page.goto('/bookings');
    const footer = page.locator('[data-slot=list-footer]');
    const last = page.getByTestId('booking-card').last();
    await expect(footer).toBeVisible();

    // act: the list settles (fonts, the count arriving) before it is measured; measuring mid-settle read a footer
    // that had not yet moved below the last row
    await expect
      .poll(async () => {
        const b = await footer.boundingBox();
        const l = await last.boundingBox();
        return b && l ? b.y - (l.y + l.height) : -1e9;
      })
      .toBeGreaterThanOrEqual(-1);
    const frame = await footer.locator('xpath=..').boundingBox();
    const bar = await footer.boundingBox();
    const lastRow = await last.boundingBox();

    // assert
    expect(frame && bar && lastRow).toBeTruthy();
    expect(bar!.y).toBeGreaterThanOrEqual(lastRow!.y + lastRow!.height - 1);
    expect(bar!.x).toBeGreaterThanOrEqual(frame!.x);
    expect(bar!.x + bar!.width).toBeLessThanOrEqual(frame!.x + frame!.width + 1);
    await expect(footer).toContainText(/1–20 of \d+ results/);
  });

  test('prev and next are at least 44px targets', async ({ page }) => {
    // arrange
    await page.goto('/bookings');
    const controls = page.getByTestId('pager-controls');
    await expect(controls).toBeVisible();

    // act
    const boxes = await page
      .locator('[data-slot=list-footer]')
      .locator('a, button')
      .evaluateAll(els =>
        els
          .filter(el => (el as HTMLElement).offsetParent !== null)
          .map(el => {
            const r = el.getBoundingClientRect();
            return { w: r.width, h: r.height };
          }),
      );

    // assert
    expect(boxes.length).toBeGreaterThanOrEqual(2);
    for (const b of boxes) {
      expect(b.w).toBeGreaterThanOrEqual(43.5);
      expect(b.h).toBeGreaterThanOrEqual(43.5);
    }
  });

  test('the page picker opens from a 44px control and gives focus back on Escape', async ({ page }) => {
    // arrange
    await page.goto('/bookings');
    const opener = page.getByRole('button', { name: /^Page 1 of 2/ });
    await expect(opener).toBeVisible();
    const box = await opener.boundingBox();

    // act
    await opener.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    // assert
    expect(box!.height).toBeGreaterThanOrEqual(43.5);
    expect(box!.width).toBeGreaterThanOrEqual(43.5);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('a link past the last page lands on the last page, filters kept', async ({ page }) => {
    // arrange / act
    await page.goto('/bookings?page=999');

    // assert: many pages
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('[data-slot=list-footer]')).toContainText(/21–\d+ of \d+ results/);
    await expect(page.getByRole('button', { name: /^Page 2 of 2/ })).toBeVisible();
  });

  test('a link past the end of a one-page result lands on page 1 with the filter on', async ({ page }) => {
    // arrange / act
    await page.goto('/bookings?status=RequireManualIntervention&page=2');

    // assert
    await expect(page).not.toHaveURL(/page=/);
    await expect(page).toHaveURL(/status=RequireManualIntervention/);
    await expect(page.getByTestId('booking-card')).toHaveCount(1);
    await expect(page.locator('[data-slot=list-footer]')).toContainText(/^1 result$/);
  });

  test('one page of results: the count reads "1 result" and there is no pager', async ({ page }) => {
    // arrange / act
    await page.goto('/bookings?status=RequireManualIntervention');
    const footer = page.locator('[data-slot=list-footer]');

    // assert
    await expect(page.getByTestId('booking-card')).toHaveCount(1);
    await expect(footer).toContainText(/^1 result$/);
    await expect(page.getByTestId('pager-controls')).toHaveCount(0);
    await expect(footer.getByRole('link')).toHaveCount(0);
  });

  test('the column header stays under the app header while a long list scrolls (desktop)', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'phones show no column header');
    // arrange
    await page.goto('/bookings');
    await expect(page.getByTestId('booking-card').first()).toBeVisible();
    const head = page.locator('[aria-hidden=true]', { hasText: 'Passenger' }).first();
    const appHeader = await page.locator('header').first().boundingBox();

    // act
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(150);
    const stuck = await head.boundingBox();

    // assert
    expect(stuck).not.toBeNull();
    expect(Math.abs(stuck!.y - (appHeader!.y + appHeader!.height))).toBeLessThanOrEqual(2);
  });
});
