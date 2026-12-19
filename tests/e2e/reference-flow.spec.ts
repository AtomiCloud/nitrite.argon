import { expect } from '@playwright/test';
import { test } from './coverage';
import { pickRadio, pickSavedPassenger, sgtDate } from './helpers';

test.describe('schedules', () => {
  test('canonicalises a bare /schedules to today + WToJ (in place: the address bar, no redirect hop)', async ({
    page,
  }) => {
    await page.goto('/schedules');
    await expect(page).toHaveURL(new RegExp(`/schedules\\?date=${sgtDate(0)}&direction=WToJ`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('pressing Book again on the canonical page keeps the canonical URL', async ({ page }) => {
    // Arrange: Book once, from another page, and wait for the address bar to settle
    await page.goto('/bookings');
    const book = page.locator('a[href="/schedules"]:visible').first();
    await book.click();
    const canonical = new RegExp(`/schedules\\?date=${sgtDate(0)}&direction=WToJ`);
    await expect(page).toHaveURL(canonical);
    // Act: Book again (a bare /schedules; Next reuses the page it already rendered)
    await book.click();
    // Assert
    await expect(page).toHaveURL(canonical);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('snaps a past date to today', async ({ page }) => {
    await page.goto(`/schedules?date=${sgtDate(-3)}&direction=JToW`);
    await expect(page).toHaveURL(new RegExp(`date=${sgtDate(0)}&direction=JToW`));
  });

  test('lists departures with prices and builds Buy links from the loaded slot list', async ({ page }) => {
    const date = sgtDate(3);
    await page.goto(`/schedules?date=${date}&direction=WToJ`);
    const slot = page.locator('[data-testid=slot][data-time="09:30:00"]');
    await expect(slot).toBeVisible();
    // excluded time for the day is not offered
    await expect(page.locator('[data-testid=slot][data-time="23:00:00"]')).toHaveCount(0);
    // discounted slot shows the struck-out subtotal
    await expect(slot.locator('s')).toHaveText(/12\.00/);
    const buy = slot.getByRole('link', { name: /buy/i });
    await expect(buy).toHaveAttribute('href', new RegExp(`date=${date}&direction=WToJ&time=09%3A30%3A00`));
  });

  test('choosing the other route and date chips navigate', async ({ page }) => {
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    const direction = page.getByRole('radiogroup', { name: 'Travel direction' });
    // a route is named by the words on it, so the names match exactly
    const toJb = direction.getByRole('radio', { name: 'Woodlands to JB', exact: true });
    await expect(toJb).toBeChecked();
    await pickRadio(direction.getByRole('radio', { name: 'JB to Woodlands', exact: true }));
    await expect(page).toHaveURL(/direction=JToW/);
    await page.getByRole('radiogroup', { name: 'Travel date' }).getByRole('radio', { checked: false }).nth(2).click();
    await expect(page).not.toHaveURL(new RegExp(`date=${sgtDate(3)}&`));
    await expect(page).toHaveURL(/direction=JToW/);
  });

  test('pre-order: an unreleased date is labelled but still bookable', async ({ page }) => {
    await page.goto(`/schedules?date=${sgtDate(60)}&direction=WToJ`);
    await expect(page.getByRole('status').filter({ hasText: /hasn't released/i })).toBeVisible();
    await expect(page.locator('[data-testid=slot]').first().getByRole('link', { name: /buy/i })).toBeVisible();
  });
});

test.describe('purchase', () => {
  test('a time not in the timetable goes back to schedules', async ({ page }) => {
    await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=03:33:00&userId=mock-user-0001`);
    await expect(page).toHaveURL(new RegExp(`/schedules\\?date=${sgtDate(3)}&direction=WToJ`));
  });

  test('shows field errors instead of opening the confirmation when the form is invalid', async ({ page }) => {
    await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
    await page.getByLabel('Passport Number').fill('K12-34');
    await page.getByTestId('review').filter({ visible: true }).click();
    await expect(page.getByText('Passport number must only contain letters and numbers')).toBeVisible();
    await expect(page.getByText('Full name must be at least 1 character long')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('buys with a saved passenger and priority, then lands on success', async ({ page }) => {
    await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
    await expect(page.getByTestId('trip-route')).toContainText('Woodlands CIQ');
    // the mock has both ways to pay on and the card is first: this is the wallet path
    await page.getByTestId('method-wallet').click();
    await pickSavedPassenger(page, 'LIM MEI LING');
    await expect(page.getByLabel('Full Name')).toHaveValue('LIM MEI LING');
    await page.getByRole('switch', { name: /priority queue/i }).click();
    await page.getByTestId('review').filter({ visible: true }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // 12.00 - 10% early bird = 10.80, + 3.00 priority
    await expect(dialog.getByTestId('confirm-total')).toHaveText(/13\.80/);
    await dialog.getByTestId('pay').click();

    await expect(page).toHaveURL(/\/bookings\/purchase\/success\?/);
    await expect(page.getByTestId('passenger-echo')).toContainText('LIM MEI LING');
    await expect(page.getByRole('link', { name: /view bookings/i })).toHaveAttribute(
      'href',
      /\/bookings\?userId=mock-user-0001/,
    );
  });
});
