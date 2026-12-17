import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './coverage';

/**
 * The shared UI primitives (buttons, fields, segmented controls, badges, copy) in their real states, on the
 * AUTH_MOCK-only /ui-gallery page. Sizes differ by project: phone targets are 44px, desktop stays compact.
 */
const css = (loc: Locator, prop: string) => loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
const px = async (loc: Locator, prop: string) => parseFloat(await css(loc, prop));
const box = async (loc: Locator) => {
  const b = await loc.boundingBox();
  expect(b).not.toBeNull();
  return b!;
};
const section = (page: Page, id: string) => page.getByTestId(id);
/** Tailwind composes `shadow-none` as a stack of transparent zero shadows. */
const isFlat = (shadow: string) => shadow === 'none' || /^(rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(, )?)+$/.test(shadow);

test.beforeEach(async ({ page }) => {
  await page.goto('/ui-gallery');
  await expect(page.getByRole('heading', { name: 'UI gallery' })).toBeVisible();
});

test.describe('buttons', () => {
  test('small buttons are 44px on a phone and compact on desktop', async ({ page, isMobile }) => {
    // Arrange
    const buttons = section(page, 'g-buttons');
    const sm = buttons.getByRole('button', { name: 'sm outline' });
    const icon = buttons.getByRole('button', { name: 'delete', exact: true });
    // Act
    const [smBox, iconBox] = [await box(sm), await box(icon)];
    // Assert
    const expected = isMobile ? 44 : 36;
    expect(smBox.height).toBe(expected);
    expect(iconBox.width).toBe(expected);
    expect(iconBox.height).toBe(expected);
  });

  test('the main CTA (lg) is 52px tall', async ({ page }) => {
    // Arrange / Act
    const lg = await box(section(page, 'g-buttons').getByRole('button', { name: 'lg catch' }));
    // Assert
    expect(lg.height).toBe(52);
  });

  test('every filled variant disables to the same solid grey, never a faded copy', async ({ page }) => {
    // Arrange
    const buttons = section(page, 'g-buttons');
    const live = buttons.getByRole('button', { name: 'default', exact: true }).first();
    const disabled = ['default', 'catch', 'destructive', 'outline', 'secondary'].map(v =>
      buttons.locator(`button[disabled][data-variant=${v}]`).first(),
    );
    // Act
    const fills = await Promise.all(disabled.map(b => css(b, 'background-color')));
    const opacities = await Promise.all(disabled.map(b => css(b, 'opacity')));
    // Assert
    await expect(live).toBeEnabled();
    expect(new Set(fills).size).toBe(1);
    expect(fills[0]).not.toBe('rgba(0, 0, 0, 0)');
    expect(opacities.every(o => o === '1')).toBe(true);
    for (const b of disabled) expect(isFlat(await css(b, 'box-shadow'))).toBe(true);
  });

  test('keyboard focus draws a 2px ink outline, off the edge', async ({ page }) => {
    // Arrange
    const first = section(page, 'g-buttons').getByRole('button').first();
    await first.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    // Act
    await expect(first).toBeFocused();
    // Assert
    expect(await css(first, 'outline-style')).toBe('solid');
    expect(await px(first, 'outline-width')).toBe(2);
    expect(await px(first, 'outline-offset')).toBe(2);
    const ink = await page.evaluate(() => {
      const probe = document.createElement('i');
      probe.className = 'bg-ink';
      document.body.appendChild(probe);
      const c = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return c;
    });
    expect(await css(first, 'outline-color')).toBe(ink);
  });

  test('loading: spinner replaces the icon, the button is busy and does not change width', async ({ page }) => {
    // Arrange
    const save = page.getByTestId('g-load');
    const idle = await box(save);
    // Act
    await save.click();
    // Assert
    await expect(save).toHaveAttribute('aria-busy', 'true');
    await expect(save).toBeDisabled();
    await expect(save.locator('[data-slot=button-spinner]')).toBeVisible();
    await expect(save).toContainText('Saving…');
    expect((await box(save)).width).toBeGreaterThanOrEqual(idle.width - 0.5);
    // a busy button keeps its colour: it is working, not unavailable
    expect(await css(save, 'background-color')).not.toBe(
      await css(page.locator('button[disabled][data-variant=default]:not([data-loading])').first(), 'background-color'),
    );
    // Act: reset
    await page.getByTestId('g-load-reset').click();
    // Assert
    await expect(save).not.toHaveAttribute('aria-busy', 'true');
    await expect(save).toBeEnabled();
    await expect(save.locator('[data-slot=button-spinner]')).toHaveCount(0);
  });
});

test.describe('fields', () => {
  test('input, select and date field share one height (48 phone / 44 desktop) and one bottom edge', async ({
    page,
    isMobile,
  }) => {
    // Arrange
    const fields = section(page, 'g-fields');
    const input = fields.locator('#g-name');
    const select = fields.locator('#g-select');
    const date = fields.locator('[data-slot=date-picker-trigger]');
    // Act
    const heights = [(await box(input)).height, (await box(select)).height, (await box(date)).height];
    const edges = await Promise.all([input, select, date].map(l => css(l, 'box-shadow')));
    // Assert
    expect(heights).toEqual(Array(3).fill(isMobile ? 48 : 44));
    for (const e of edges) expect(e).toMatch(/0px 2px 0px 0px/);
  });

  test('an invalid field is red with its message under it, wired for screen readers', async ({ page }) => {
    // Arrange
    const field = section(page, 'g-fields').locator('#g-bad');
    const error = section(page, 'g-fields').locator('#g-bad-error');
    // Act
    const [fieldBox, errorBox] = [await box(field), await box(error)];
    // Assert
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAttribute('aria-describedby', 'g-bad-error');
    await expect(error).toHaveAttribute('role', 'alert');
    expect(await px(error, 'font-size')).toBe(13);
    expect(await css(error, 'color')).toBe(await css(field, 'border-top-color'));
    expect(errorBox.y - (fieldBox.y + fieldBox.height)).toBeCloseTo(6, 0);
  });

  test('a focused field gets a primary edge', async ({ page }) => {
    // Arrange
    const input = section(page, 'g-fields').locator('#g-passport');
    // Act
    await input.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    // Assert
    await expect(input).toBeFocused();
    expect(await css(input, 'box-shadow')).toContain('0px 2px 0px 0px');
    expect(await css(input, 'border-top-color')).not.toBe(
      await css(section(page, 'g-fields').locator('#g-name'), 'border-top-color'),
    );
  });

  test('the checkbox is a 20px box with a 44px tap area', async ({ page }) => {
    // Arrange
    const checkbox = section(page, 'g-fields').getByRole('checkbox').first();
    await checkbox.scrollIntoViewIfNeeded();
    const b = await box(checkbox);
    await expect(checkbox).toBeChecked();
    // Act: tap 8px above the box, outside it but inside the 44px target
    await page.mouse.click(b.x + b.width / 2, b.y - 8);
    // Assert
    expect(b.width).toBe(20);
    await expect(checkbox).not.toBeChecked();
  });

  test('the select menu is an ink-framed card with 40px rows and a check on the chosen one', async ({ page }) => {
    // Arrange / Act
    await section(page, 'g-fields').locator('#g-select').click();
    const menu = page.locator('[data-slot=select-content]');
    const chosen = page.getByRole('option', { name: 'Booking' });
    // Assert
    await expect(menu).toBeVisible();
    expect(await px(menu, 'border-top-width')).toBe(2);
    expect((await box(chosen)).height).toBeGreaterThanOrEqual(40);
    await expect(chosen.locator('[data-slot=select-item-indicator] svg')).toBeVisible();
    await expect(
      page.getByRole('option', { name: 'Refund' }).locator('[data-slot=select-item-indicator] svg'),
    ).toHaveCount(0);
  });
});

test.describe('segmented controls', () => {
  test('a pill track (44px) holds a raised thumb with an ink outline on the chosen item only', async ({ page }) => {
    // Arrange
    const group = section(page, 'g-segments')
      .getByRole('group', { name: 'Gender' })
      .or(section(page, 'g-segments').getByRole('radiogroup', { name: 'Gender' }));
    const m = group.getByRole('radio', { name: 'M' }).or(group.getByRole('button', { name: 'M' }));
    const f = group.getByRole('radio', { name: 'F' }).or(group.getByRole('button', { name: 'F' }));
    // Act
    const track = await box(group);
    // Assert
    expect(track.height).toBeGreaterThanOrEqual(44);
    expect(await px(group, 'border-top-left-radius')).toBeGreaterThan(20);
    expect(await css(m, 'border-top-color')).not.toBe(await css(f, 'border-top-color'));
    await expect.poll(async () => isFlat(await css(m, 'box-shadow'))).toBe(false);
    await expect.poll(async () => isFlat(await css(f, 'box-shadow'))).toBe(true);
    // Act: choose F
    await f.click();
    // Assert: the thumb moves
    await expect.poll(async () => isFlat(await css(f, 'box-shadow'))).toBe(false);
    await expect.poll(async () => isFlat(await css(m, 'box-shadow'))).toBe(true);
  });
});

test.describe('badges', () => {
  test('status badges and role badges are 24px tall and keep an edge on paper', async ({ page }) => {
    // Arrange
    const badges = section(page, 'g-badges');
    const status = badges.getByText('success', { exact: true });
    const role = badges.getByText('admin', { exact: true });
    // Act / Assert
    expect((await box(status)).height).toBe(24);
    expect((await box(role)).height).toBe(24);
    expect(await css(status, 'box-shadow')).not.toBe('none'); // the inset ring
    expect(await css(role, 'font-weight')).toBe('700');
  });
});

test.describe('copy button', () => {
  test('copies the value, says "Copied", then resets', async ({ page, context }) => {
    // Arrange
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const copy = page.getByRole('button', { name: 'Copy ticket number' });
    // 44px on a phone, 36px on desktop
    const size = await box(copy);
    expect(size.width).toBe(size.height);
    expect(size.height).toBeGreaterThanOrEqual(36);
    // Act
    await copy.click();
    // Assert
    await expect(copy).toHaveAttribute('data-copied', 'true');
    await expect(section(page, 'g-copy').getByRole('status')).toHaveText('Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('KTM-2048-7731');
    await expect(copy).not.toHaveAttribute('data-copied', 'true', { timeout: 5_000 });
    await expect(section(page, 'g-copy').getByRole('status')).toHaveText('');
  });

  test('is 44px wide and tall on phones', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone target size');
    // Arrange / Act
    const size = await box(page.getByRole('button', { name: 'Copy ticket number' }));
    // Assert
    expect(size.width).toBe(44);
    expect(size.height).toBe(44);
  });
});
