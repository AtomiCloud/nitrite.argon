import { expect } from '@playwright/test';
import { test } from './coverage';
import { sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Purchase Tickets on a day that sells nothing (the mock zinc excludes every departure that day). Late every day
 * "today" is this page, and on a phone its mascot is its largest paint: the mascot must load with the page, not
 * after the scripts. The same day and hook are the performance gate's "schedules-empty" case.
 */
const DAY = sgtDate(2);

/** Makes `date` (or no date) the day the mock sells nothing. */
const soldOut = (request: import('@playwright/test').APIRequestContext, date?: string) =>
  request.post(`${ZINC_URL}/__mock/schedule/empty`, { data: date ? { date } : {} });

// one after the other, and the hook is lifted after each test whatever happened
test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ request }) => {
  const r = await soldOut(request, DAY);
  expect(r.ok()).toBe(true);
});
test.afterEach(async ({ request }) => {
  await soldOut(request);
});

test('a day that sells nothing shows the empty state, and its mascot loads with the page', async ({ page }) => {
  // Arrange / Act
  await page.goto(`/schedules?date=${DAY}&direction=WToJ`);
  // Assert
  await expect(page.getByText('No schedules found')).toBeVisible();
  await expect(page.locator('[data-testid=slot]')).toHaveCount(0);
  const mascot = page.locator('[data-mood="sleepy"] img');
  await expect(mascot).toHaveAttribute('loading', 'eager');
  await expect(mascot).toHaveAttribute('fetchpriority', 'high');
  await expect(mascot).toHaveAttribute('sizes', '(min-width: 640px) 160px, 128px');
});

test('the other direction sells nothing that day either, and another day still does', async ({ page }) => {
  // Act
  await page.goto(`/schedules?date=${DAY}&direction=JToW`);
  // Assert
  await expect(page.getByText('No schedules found')).toBeVisible();
  // Act
  await page.goto(`/schedules?date=${sgtDate(3)}&direction=JToW`);
  // Assert
  await expect(page.locator('[data-testid=slot]').first()).toBeVisible();
});

test('once the hook is lifted the day sells tickets again', async ({ page, request }) => {
  // Arrange
  await soldOut(request);
  // Act
  await page.goto(`/schedules?date=${DAY}&direction=WToJ`);
  // Assert
  await expect(page.locator('[data-testid=slot]').first()).toBeVisible();
});
