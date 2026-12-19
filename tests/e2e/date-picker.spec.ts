import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { clickPanelDay, pickDay, pickRange, sgtDate } from './helpers';

/** [day, month] of a dd-MM-yyyy string. */
const dayMonth = (d: string) => ({ day: Number(d.slice(0, 2)), month: Number(d.slice(3, 5)) });

const trigger = (page: Page) => page.getByTestId('date-picker-trigger');
const popover = (page: Page) => page.locator('[data-slot=popover-content]');
/** Open the travel-date calendar and wait for its grid: the grid is its own chunk, so it can land a moment later. */
const openCalendar = async (page: Page) => {
  await trigger(page).click();
  await expect(popover(page).locator('[role=grid]')).toBeVisible();
};
const dayButton = (page: Page, day: number) =>
  popover(page).locator('td:not([data-outside]) button').getByText(String(day), { exact: true });

test.describe('shared date picker: travel date (BunnyBooker behaviour)', () => {
  test('the button spells out the chosen day and the calendar opens on its month', async ({ page }) => {
    // Arrange
    const date = sgtDate(3);
    await page.goto(`/schedules?date=${date}&direction=WToJ`);
    // Act
    await expect(trigger(page)).toContainText(/\d{1,2} \w+ \d{4}/);
    await openCalendar(page);
    // Assert
    await expect(popover(page)).toBeVisible();
    await expect(popover(page).locator('[role=grid]')).toBeVisible();
    await expect(popover(page).locator('td[data-selected=true]')).toHaveCount(1);
    await expect(popover(page).locator('td[data-selected=true]')).toContainText(String(dayMonth(date).day));
  });

  test('days before today and months before this one are closed', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(0)}&direction=WToJ`);
    await openCalendar(page);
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
    await openCalendar(page);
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
    await openCalendar(page);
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
    // the grid is its own chunk: wait until it is there and holds focus
    await expect(popover(page).locator('[role=grid] button:focus')).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    // Assert
    await expect(page).toHaveURL(new RegExp(`date=${sgtDate(4)}&direction=WToJ`));
  });

  test('opened before the calendar has loaded: focus waits in the popover, then lands on the day', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'keyboard path is a desktop behaviour');
    // Arrange: hold the calendar chunk back, as a slow network would
    let held = false;
    await page.route(/date[-_]panel/, async route => {
      held = true;
      await new Promise(resolve => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await trigger(page).focus();
    // Act
    await page.keyboard.press('Enter');
    // Assert: while it loads, the placeholder (inside the popover) has focus
    await expect(popover(page)).toBeVisible();
    if (held)
      await expect(
        popover(page).locator('[data-slot=date-picker-panel-loading]:focus, [role=grid] button:focus'),
      ).toHaveCount(1);
    // then the grid takes focus on the chosen day and the keyboard works
    await expect(popover(page).locator('td[data-selected=true] button:focus')).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`date=${sgtDate(4)}&direction=WToJ`));
  });

  test('the calendar fits inside the screen', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    // Act
    await openCalendar(page);
    // Assert
    const box = await popover(page).boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width);
  });
});

const panel = (page: Page) => page.locator('[data-slot=date-picker-panel]');
const monthSelect = (page: Page) => panel(page).getByRole('combobox', { name: /month/i });
const yearSelect = (page: Page) => panel(page).getByRole('combobox', { name: /year/i });

test.describe('shared date picker: month and year navigation', () => {
  test('the month and year dropdowns jump the calendar, and months before today stay closed', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await openCalendar(page);
    const thisYear = Number(sgtDate(0).slice(6));
    // Act
    await yearSelect(page).selectOption(String(thisYear + 1));
    await monthSelect(page).selectOption('2');
    // Assert
    await expect(panel(page).getByRole('grid')).toHaveAccessibleName(new RegExp(`February ${thisYear + 1}`));
    await expect(popover(page).getByRole('button', { name: /previous month/i })).toBeEnabled();
    await expect(yearSelect(page).locator('option').first()).toHaveText(String(thisYear));
  });

  test('the arrows step a month and the dropdowns follow', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(0)}&direction=WToJ`);
    await openCalendar(page);
    const month = Number(sgtDate(0).slice(3, 5));
    // Act
    await popover(page)
      .getByRole('button', { name: /next month/i })
      .click();
    // Assert
    await expect(monthSelect(page)).toHaveValue(String((month % 12) + 1));
    await expect(popover(page).getByRole('button', { name: /previous month/i })).toBeEnabled();
  });

  test('Escape closes the calendar and gives focus back to the button', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard path is a desktop behaviour');
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await openCalendar(page);
    // Act
    await page.keyboard.press('Escape');
    // Assert
    await expect(popover(page)).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
  });

  test('opening lands on the chosen day so the arrow keys work straight away', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard path is a desktop behaviour');
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    // Act
    await openCalendar(page);
    // Assert
    await expect(popover(page).locator('td[data-selected=true] button')).toBeFocused();
  });
});

test.describe('shared date picker: bookings filter', () => {
  test('picks a day into the URL and the clear button removes it', async ({ page }) => {
    // Arrange
    await page.goto('/bookings');
    const filter = page.getByTestId('filter-date');
    // on phones the filters fold behind a toggle that only works once React has hydrated
    const toggle = page.getByTestId('filters-toggle');
    await expect(async () => {
      if (!(await filter.isVisible())) await toggle.click({ timeout: 1000 });
      await expect(filter).toBeVisible({ timeout: 1000 });
    }).toPass();
    const target = sgtDate(0);
    // Act
    await pickDay(page, filter, target);
    // Assert
    await expect(page).toHaveURL(new RegExp(`date=${target}`));
    await expect(filter).not.toHaveAttribute('data-empty', 'true');
    // Act
    await page.getByRole('button', { name: /clear date/i }).click();
    // Assert
    await expect(page).not.toHaveURL(/date=/);
    await expect(filter).toHaveAttribute('data-empty', 'true');
  });
});

test.describe('shared date picker: passport expiry', () => {
  test('the passenger dialog offers only years from six months out and closes earlier days', async ({ page }) => {
    // Arrange
    await page.goto('/passengers');
    await page.getByTestId('create-passenger').first().click();
    const dialog = page.getByRole('dialog');
    const earliest = new Date();
    earliest.setMonth(earliest.getMonth() + 6);
    // Act
    await dialog.getByRole('button', { name: /Passport Expiry Date|Passport expiry date/ }).click();
    // Assert
    await expect(yearSelect(page).locator('option').first()).toHaveText(String(earliest.getFullYear()));
    await expect(popover(page).getByRole('button', { name: /previous month/i })).toBeDisabled();
    await expect(popover(page).locator('td[data-disabled=true]').first()).toBeVisible();
  });

  test('checkout closes passport expiries earlier than six months after the trip', async ({ page }) => {
    // Arrange
    await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
    const earliest = new Date();
    earliest.setMonth(earliest.getMonth() + 6);
    // Act
    await page
      .getByRole('button', { name: /Passport expiry/i })
      .first()
      .click();
    // Assert
    await expect(yearSelect(page).locator('option').first()).toHaveText(String(earliest.getFullYear()));
    await expect(popover(page).getByRole('button', { name: /previous month/i })).toBeDisabled();
  });

  test('a picked expiry shows on the button in long form', async ({ page }) => {
    // Arrange
    await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
    const year = new Date().getFullYear() + 5;
    // Act
    await pickDay(page, page.getByRole('button', { name: /Passport expiry/i }).first(), `15-06-${year}`);
    // Assert
    await expect(page.getByRole('button', { name: /Passport expiry/i }).first()).toContainText(`15 June ${year}`);
  });
});

test.describe('shared date picker: nothing else picks a date', () => {
  for (const route of ['/', '/schedules', '/bookings', '/passengers', '/transactions', '/withdrawals']) {
    test(`${route} has no native date inputs`, async ({ page }) => {
      // Arrange
      await page.goto(route);
      // Act
      const native = page.locator('input[type=date], input[type=datetime-local], input[type=month]');
      // Assert
      await expect(native).toHaveCount(0);
    });
  }
});

test.describe('shared date picker: range filters (admin)', () => {
  test.skip(!(process.env.AUTH_MOCK_ROLES ?? '').split(',').includes('admin'), 'needs AUTH_MOCK_ROLES=admin,owner');

  test('P&L: "From" cannot pass "To" and "To" cannot precede "From"', async ({ page }) => {
    // Arrange
    await page.goto('/pnl?from=01-11-2026&to=20-11-2026');
    // Act
    await page.getByRole('button', { name: /^From / }).click();
    // Assert
    await expect(
      popover(page).locator('td:not([data-outside]) button').getByText('21', { exact: true }),
    ).toBeDisabled();
    await expect(popover(page).locator('td:not([data-outside]) button').getByText('20', { exact: true })).toBeEnabled();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^To / }).click();
    await expect(
      popover(page).locator('td:not([data-outside]) button').getByText('1', { exact: true }).first(),
    ).toBeEnabled();
    await expect(popover(page).locator('td:not([data-outside]) button').getByText('19', { exact: true })).toBeEnabled();
  });

  test('money filters: one range popover picks From and To into the URL and clears', async ({ page }) => {
    // Arrange
    await page.goto('/transactions');
    const range = page.getByRole('button', { name: /^Date range / });
    // Act
    await pickRange(page, range, '01-12-2026', '15-12-2026');
    // Assert
    await expect(page).toHaveURL(/after=01-12-2026/);
    await expect(page).toHaveURL(/before=15-12-2026/);
    await expect(popover(page)).toHaveCount(0);
    await expect(range).toContainText('1 Dec 2026 – 15 Dec 2026');
    // Act
    await page.getByRole('button', { name: /clear date/i }).click();
    // Assert
    await expect(page).not.toHaveURL(/after=/);
    await expect(page).not.toHaveURL(/before=/);
  });

  test('range: an earlier second click swaps the ends, and the first click alone changes nothing', async ({ page }) => {
    // Arrange
    await page.goto('/transactions');
    const range = page.getByRole('button', { name: /^Date range / });
    await range.click();
    // Act
    await clickPanelDay(page, '20-12-2026');
    // Assert
    await expect(popover(page)).toBeVisible();
    await expect(page).not.toHaveURL(/after=/);
    // Act
    await clickPanelDay(page, '05-12-2026');
    // Assert
    await expect(page).toHaveURL(/after=05-12-2026/);
    await expect(page).toHaveURL(/before=20-12-2026/);
  });

  test('phone: the P&L From/To triggers show the whole date', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout');
    // Arrange
    await page.goto('/pnl?from=01-11-2026&to=20-11-2026');
    // Act
    const clipped = await page
      .locator('[data-slot=date-picker-trigger] > span')
      .evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth).length);
    // Assert
    expect(clipped).toBe(0);
  });
});

test.describe('shared date picker: accessibility and density', () => {
  test('the trigger announces the field and the chosen date; the popover is named', async ({ page }) => {
    // Arrange
    await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
    const year = new Date().getFullYear() + 5;
    const expiry = page.getByRole('button', { name: /Passport expiry/i }).first();
    // Act
    await pickDay(page, expiry, `15-06-${year}`);
    // Assert: label AND date
    await expect(expiry).toHaveAccessibleName(new RegExp(`Passport expiry.*15 June ${year}`, 'i'));
    // Act
    await expiry.click();
    // Assert
    await expect(page.getByRole('dialog', { name: /Passport expiry/i })).toBeVisible();
  });

  test('a clear button is named after its field', async ({ page }) => {
    // Arrange
    await page.goto('/bookings');
    const filter = page.getByTestId('filter-date');
    const toggle = page.getByTestId('filters-toggle');
    await expect(async () => {
      if (!(await filter.isVisible())) await toggle.click({ timeout: 1000 });
      await expect(filter).toBeVisible({ timeout: 1000 });
    }).toPass();
    // Act
    await pickDay(page, filter, sgtDate(0));
    // Assert
    await expect(page.getByRole('button', { name: /clear date: .+/i })).toBeVisible();
  });

  test('leading days of the previous month stay visible (faded) even at the earliest month', async ({ page }) => {
    // Arrange: min month = this month, so the first row starts with last month's days when it does not start on Sunday
    await page.goto(`/schedules?date=${sgtDate(0)}&direction=WToJ`);
    // Act
    await openCalendar(page);
    // Assert: every row has seven day cells
    const cells = await popover(page).locator('tbody tr').first().locator('td').count();
    expect(cells).toBe(7);
    expect(await popover(page).locator('tbody tr').first().locator('td button').count()).toBe(7);
  });

  test('the calendar is compact on desktop (36px days) and has 44px days and controls on phones', async ({
    page,
    isMobile,
  }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await openCalendar(page);
    // Act
    const day = await popover(page).locator('td button').first().boundingBox();
    const next = await popover(page)
      .getByRole('button', { name: /next month/i })
      .boundingBox();
    const monthSel = await monthSelect(page).boundingBox();
    // Assert
    expect(day!.height).toBe(isMobile ? 44 : 36);
    expect(next!.height).toBeGreaterThanOrEqual(isMobile ? 44 : 36);
    expect(monthSel!.height).toBeGreaterThanOrEqual(isMobile ? 44 : 36);
  });
});

const css = (loc: import('@playwright/test').Locator, prop: string, pseudo?: string) =>
  loc.evaluate(
    (el, [p, ps]) => getComputedStyle(el, ps || undefined).getPropertyValue(p as string),
    [prop, pseudo ?? ''],
  );

test.describe('shared date picker: polish (Mobbin audit)', () => {
  test('day cells are 44px on a phone and compact from sm up', async ({ page, isMobile }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await openCalendar(page);
    // Act
    const cell = popover(page).locator('td[data-selected=true] button');
    const box = await cell.boundingBox();
    // Assert
    expect(box).not.toBeNull();
    expect(box!.height).toBe(isMobile ? 44 : 36);
    if (isMobile) expect(box!.width).toBeGreaterThanOrEqual(44);
  });

  test('today is a small dot under the number, not a second filled day', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await openCalendar(page);
    const today = popover(page).locator('td[data-today=true]');
    const selected = popover(page).locator('td[data-selected=true] button');
    const todayButton = today.locator('button');
    // Act
    const dot = {
      width: await css(today, 'width', '::after'),
      radius: await css(today, 'border-top-left-radius', '::after'),
      fill: await css(today, 'background-color', '::after'),
    };
    // Assert
    expect(dot.width).toBe('4px');
    expect(dot.fill).not.toBe('rgba(0, 0, 0, 0)');
    expect(parseFloat(dot.radius)).toBeGreaterThan(0);
    // no fill and no box on the day itself: only the chosen day is filled
    expect(await css(todayButton, 'background-color')).toBe('rgba(0, 0, 0, 0)');
    expect(await css(todayButton, 'border-top-color')).toBe('rgba(0, 0, 0, 0)');
    expect(await css(selected, 'background-color')).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('past days are greyed and struck through; days of other months are faded but not struck', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(0)}&direction=WToJ`);
    await openCalendar(page);
    const { day } = dayMonth(sgtDate(0));
    // Act / Assert
    if (day > 1) {
      const past = dayButton(page, day - 1);
      await expect(past).toBeDisabled();
      expect(await css(past, 'text-decoration-line')).toContain('line-through');
    }
    const outside = popover(page).locator('td[data-outside=true] button').first();
    expect(await css(outside, 'text-decoration-line')).not.toContain('line-through');
    expect(parseFloat(await css(outside, 'opacity'))).toBeLessThan(1);
    // the open days are plain
    expect(await css(dayButton(page, day), 'text-decoration-line')).not.toContain('line-through');
  });

  test('the field shows a thick primary edge while its calendar is open', async ({ page }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    const idle = await css(trigger(page), 'border-top-color');
    // Act
    await openCalendar(page);
    // Assert
    await expect(trigger(page)).toHaveAttribute('aria-expanded', 'true');
    expect(await css(trigger(page), 'border-top-color')).not.toBe(idle);
    expect(await css(trigger(page), 'box-shadow')).not.toBe('none');
  });

  test('the phone calendar fills the screen width with seven 44px columns', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout');
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    // Act
    await openCalendar(page);
    // Assert
    const widths = await popover(page)
      .locator('[role=grid] tr:nth-child(2) td')
      .evaluateAll(tds => tds.map(td => td.getBoundingClientRect().width));
    expect(widths).toHaveLength(7);
    for (const w of widths) expect(w).toBeGreaterThanOrEqual(44);
  });
});

test.describe('shared date picker: small phones and field size', () => {
  for (const width of [320, 360, 390]) {
    test(`at ${width}px wide the seven day columns are each at least 44px and the calendar fits`, async ({
      page,
      isMobile,
    }) => {
      test.skip(!isMobile, 'phone layout');
      // Arrange
      await page.setViewportSize({ width, height: 700 });
      await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
      // Act
      await openCalendar(page);
      // Assert
      const widths = await popover(page)
        .locator('[role=grid] tr:nth-child(2) td')
        .evaluateAll(tds => tds.map(td => td.getBoundingClientRect().width));
      expect(widths).toHaveLength(7);
      for (const w of widths) expect(w).toBeGreaterThanOrEqual(43.9);
      const box = await popover(page).boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      const cell = await popover(page).locator('td[data-selected=true] button').boundingBox();
      expect(cell!.height).toBe(44);
    });
  }

  test('the standard picker is the shared field size (48px phone / 44px desktop) with 16px text on phones', async ({
    page,
    isMobile,
  }) => {
    // Arrange / Act
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    const box = await trigger(page).boundingBox();
    const size = await trigger(page).evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    // Assert
    expect(box!.height).toBe(isMobile ? 48 : 44);
    expect(size).toBe(isMobile ? 16 : 14);
  });

  test('the calendar month and year selects are 16px on phones (no iOS zoom)', async ({ page, isMobile }) => {
    // Arrange
    await page.goto(`/schedules?date=${sgtDate(3)}&direction=WToJ`);
    await openCalendar(page);
    // Act
    const size = await monthSelect(page).evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    // Assert
    expect(size).toBe(isMobile ? 16 : 14);
  });
});
