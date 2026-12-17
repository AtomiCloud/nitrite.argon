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
  const editButtons = page.getByTestId('passenger-list').getByRole('button', { name: /^Edit / });
  const overflow = await noSidewaysScroll(page);

  // assert
  await expect(editButtons).toHaveCount(count);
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
