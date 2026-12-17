import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { sgtDate } from './helpers';

/** [day, month] of a dd-MM-yyyy string. */
const dayMonth = (d: string) => ({ day: Number(d.slice(0, 2)), month: Number(d.slice(3, 5)) });

const trigger = (page: Page) => page.getByTestId('date-picker-trigger');
const popover = (page: Page) => page.locator('[data-slot=popover-content]');
const dayButton = (page: Page, day: number) =>
  popover(page).locator('td:not([data-outside]) button').getByText(String(day), { exact: true });

test.describe('travel date picker (BunnyBooker behaviour)', () => {
  test('the button spells out the chosen day and the calendar opens on its month', async ({ page }) => {
    // Arrange
    const date = sgtDate(3);
    await page.goto(`/schedules?date=${date}&direction=WToJ`);
    // Act
    await expect(trigger(page)).toContainText(/\d{1,2} \w+ \d{4}/);
    await trigger(page).click();
    // Assert
    await expect(popover(page)).toBeVisible();
    await expect(popover(page).locator('[role=grid]')).toBeVisible();
    await expect(popover(page).locator('td[data-selected=true]')).toHaveCount(1);
    await expect(popover(page).locator('td[data-selected=true]')).toContainText(String(dayMonth(date).day));
  });

  test('days before today and months before this one are closed', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(0)}&direction=WToJ`);
    await trigger(page).click();
    // Act
    const prev = popover(page).getByRole('button', { name: /previous month/i });
    // Assert
    await expect(prev).toBeDisabled();
    const today = dayMonth(sgtDate(0));
    if (today.day > 1) await expect(dayButton(page, today.day - 1)).toBeDisabled();
    await expect(dayButton(page, today.day)).toBeEnabled();
  });

  test('picking a day closes the calendar, moves the date and updates the button', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=JToW`);
    const target = sgtDate(5);
    await trigger(page).click();
    // Act
    if (dayMonth(target).month !== dayMonth(sgtDate(3)).month) {
      await popover(page)
        .getByRole('button', { name: /next month/i })
        .click();
    }
    await dayButton(page, dayMonth(target).day).click();
    // Assert
    await expect(page).toHaveURL(new RegExp(`date=${target}&direction=JToW`));
    await expect(popover(page)).toHaveCount(0);
    await expect(trigger(page)).toContainText(String(dayMonth(target).day));
  });

  test('clicking the chosen day again keeps it (no clearing)', async ({ page }) => {
    // Arrange
    const date = sgtDate(3);
    await page.goto(`/schedules?date=${date}&direction=WToJ`);
    await trigger(page).click();
    // Act
    await dayButton(page, dayMonth(date).day).click();
    // Assert
    await expect(page).toHaveURL(new RegExp(`date=${date}&direction=WToJ`));
    await expect(trigger(page)).toContainText(String(dayMonth(date).day));
  });

  test('keyboard: open with Enter, arrow to the next day, Enter picks it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard path is a desktop behaviour');
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await trigger(page).focus();
    // Act
    await page.keyboard.press('Enter');
    await expect(popover(page)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    // Assert
    await expect(page).toHaveURL(new RegExp(`date=${sgtDate(4)}&direction=WToJ`));
  });

  test('the calendar fits inside the screen', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    // Act
    await trigger(page).click();
    // Assert
    const box = await popover(page).boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width);
  });
});
