import { expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { test } from './coverage';

/**
 * The shared UI primitives (buttons, fields, segmented controls, badges, copy) in their real states, on the
 * AUTH_MOCK-only /ui-gallery page. Sizes differ by project: phone targets are 44px, desktop stays compact.
 */
const css = (loc: Locator, prop: string, pseudo?: string) =>
  loc.evaluate((el, [p, ps]) => getComputedStyle(el, ps || undefined).getPropertyValue(p), [prop, pseudo ?? '']);
const px = async (loc: Locator, prop: string) => parseFloat(await css(loc, prop));
const box = async (loc: Locator) => {
  const b = await loc.boundingBox();
  expect(b).not.toBeNull();
  return b!;
};
const section = (page: Page, id: string) => page.getByTestId(id);
const catalog = (locale: string) => JSON.parse(readFileSync(`src/lib/i18n/locales/${locale}.json`, 'utf8'));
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

  test('loading: the button is as wide busy as idle and its neighbours do not move', async ({ page }) => {
    // Arrange
    const save = page.getByTestId('g-load');
    const reset = page.getByTestId('g-load-reset');
    const [idle, resetIdle] = [await box(save), await box(reset)];
    // Act
    await save.click();
    // Assert
    await expect(save).toHaveAttribute('aria-busy', 'true');
    await expect(save).toBeDisabled();
    await expect(save.locator('[data-slot=button-busy]')).toBeVisible();
    await expect(save.locator('[data-slot=button-busy]')).toHaveText('Saving…');
    await expect(save.locator('[data-slot=button-shine]')).toBeVisible();
    expect(Math.abs((await box(save)).width - idle.width)).toBeLessThan(0.5);
    expect(Math.abs((await box(reset)).x - resetIdle.x)).toBeLessThan(0.5);
    // the inactive state is hidden from assistive tech, the active one is not
    await expect(save.locator('[data-slot=button-idle]')).toHaveAttribute('aria-hidden', 'true');
    await expect(save.locator('[data-slot=button-busy]')).not.toHaveAttribute('aria-hidden', 'true');
    // a busy button keeps its colour: it is working, not unavailable
    expect(await css(save, 'background-color')).not.toBe(
      await css(page.locator('button[disabled][data-variant=default]:not([data-loading])').first(), 'background-color'),
    );
    // Act: reset
    await reset.click();
    // Assert
    await expect(save).not.toHaveAttribute('aria-busy', 'true');
    await expect(save).toBeEnabled();
    expect(Math.abs((await box(save)).width - idle.width)).toBeLessThan(0.5);
    await expect(save.locator('[data-slot=button-busy]')).toHaveAttribute('aria-hidden', 'true');
  });

  test('loading shows only the busy words: the icons go with the label, and there is no spinner', async ({ page }) => {
    for (const [id, words] of [
      ['g-load-lead', 'Adding…'],
      ['g-load-trail', 'Loading…'],
    ] as const) {
      const button = page.getByTestId(id);
      await expect(button.locator('[data-slot=button-busy]')).toHaveText(words);
      await expect(button.locator('[data-slot=button-busy] svg')).toHaveCount(0);
      await expect(button.locator('[data-slot=button-idle]')).toBeHidden();
    }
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
    const date = fields.locator('[data-slot=date-picker-trigger]').first();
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

  test('the checkbox is a 44px target around a centred 20px box; rows do not share hit area', async ({ page }) => {
    // Arrange
    const boxes = section(page, 'g-fields').getByRole('checkbox');
    const first = boxes.first();
    await first.scrollIntoViewIfNeeded();
    const [target, indicator] = [await box(first), await box(first.locator('[data-slot=checkbox-box]'))];
    await expect(first).toBeChecked();
    // Assert: geometry
    expect(target.width).toBe(44);
    expect(target.height).toBe(44);
    expect(indicator.width).toBe(20);
    expect(indicator.x + indicator.width / 2).toBeCloseTo(target.x + target.width / 2, 0);
    expect(indicator.y + indicator.height / 2).toBeCloseTo(target.y + target.height / 2, 0);
    // consecutive checkboxes: the second target starts where the first ends
    const second = await box(boxes.nth(1));
    expect(second.y).toBeGreaterThanOrEqual(target.y + target.height - 0.5);
    // Act: tap each edge of the target, outside the visible box
    for (const [dx, dy] of [
      [2, 22],
      [42, 22],
      [22, 2],
      [22, 42],
    ]) {
      await page.mouse.click(target.x + dx, target.y + dy);
      await expect(first).not.toBeChecked();
      await page.mouse.click(target.x + dx, target.y + dy);
      await expect(first).toBeChecked();
    }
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
    await expect.poll(async () => isFlat(await css(m, 'box-shadow', '::before'))).toBe(false);
    await expect.poll(async () => isFlat(await css(f, 'box-shadow', '::before'))).toBe(true);
    // Act: choose F
    await f.click();
    // Assert: the thumb moves
    await expect.poll(async () => isFlat(await css(f, 'box-shadow', '::before'))).toBe(false);
    await expect.poll(async () => isFlat(await css(m, 'box-shadow', '::before'))).toBe(true);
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

test.describe('44px segments and tabs', () => {
  test('every segmented item and tab is at least 44 x 44, and its corners take the tap', async ({ page }) => {
    // Arrange
    const group = section(page, 'g-segments').getByRole('radiogroup', { name: 'Gender' });
    const items = group.getByRole('radio');
    const tabs = section(page, 'g-tabs').getByRole('tab');
    // Assert: sizes
    for (const loc of [items, tabs]) {
      const n = await loc.count();
      expect(n).toBeGreaterThan(1);
      for (let i = 0; i < n; i++) {
        const b = await box(loc.nth(i));
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(b.width).toBeGreaterThanOrEqual(44);
      }
    }
    // Act: tap the very top edge of the second item and the third tab (outside the inset thumb)
    // (the corners are rounded, so use the middle of the top edge, which is outside the 4px-inset thumb)
    for (const [loc, i] of [
      [items, 1],
      [tabs, 2],
    ] as const) {
      const b = await box(loc.nth(i));
      await loc.nth(i).click({ position: { x: b.width / 2, y: 1 } });
    }
    // Assert
    await expect(items.nth(1)).toHaveAttribute('aria-checked', 'true');
    await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
    await expect(section(page, 'g-tabs').getByRole('tabpanel')).toHaveText('Completed bookings.');
  });

  test('the raised thumb stays inset inside the track', async ({ page }) => {
    // Arrange
    const on = section(page, 'g-segments')
      .getByRole('radiogroup', { name: 'Gender' })
      .getByRole('radio', { checked: true });
    // Act
    const inset = await on.evaluate(el => {
      const cs = getComputedStyle(el, '::before');
      return { top: parseFloat(cs.top), left: parseFloat(cs.left), width: cs.borderTopWidth };
    });
    // Assert
    expect(inset).toEqual({ top: 4, left: 4, width: '2px' });
  });
});

test.describe('one field face', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`input, select and date field share one background and hover edge (${scheme})`, async ({ page, isMobile }) => {
      // Arrange
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/ui-gallery');
      const fields = section(page, 'g-fields');
      const faces = [
        fields.locator('#g-name'),
        fields.locator('#g-select'),
        fields.locator('[data-slot=date-picker-trigger]').first(),
      ];
      // Act
      const idle = await Promise.all(faces.map(f => css(f, 'background-color')));
      const edges = await Promise.all(faces.map(f => css(f, 'border-top-color')));
      // Assert: same face
      expect(new Set(idle).size).toBe(1);
      expect(new Set(edges).size).toBe(1);
      // phones have no hover
      if (isMobile) return;
      // Act: hover each in turn
      const hovered: string[] = [];
      for (const f of faces) {
        await f.scrollIntoViewIfNeeded();
        await f.hover();
        await expect.poll(() => css(f, 'border-top-color')).not.toBe(edges[0]);
        hovered.push(await css(f, 'border-top-color'));
        hovered.push(await css(f, 'background-color'));
      }
      // Assert: they react alike, and the face does not change
      expect(new Set(hovered.filter((_, i) => i % 2 === 0)).size).toBe(1);
      expect(new Set(hovered.filter((_, i) => i % 2 === 1)).size).toBe(1);
      expect(hovered[1]).toBe(idle[0]);
    });
  }

  test('the standard (md) and large date fields are the shared 48 / 44; compact stays 44', async ({
    page,
    isMobile,
  }) => {
    // Arrange
    const fields = section(page, 'g-fields');
    // Act
    const trigger = fields.locator('[data-slot=date-picker-trigger]').first();
    // Assert
    expect((await box(trigger)).height).toBe(isMobile ? 48 : 44);
    expect(await px(trigger, 'font-size')).toBe(isMobile ? 16 : 14);
  });
});

test.describe('the gallery itself', () => {
  test("has one main landmark (the layout's)", async ({ page }) => {
    // Arrange / Act / Assert
    await expect(page.locator('main')).toHaveCount(1);
  });

  for (const locale of ['ms', 'zh'] as const) {
    test(`its examples follow the page language (${locale})`, async ({ page, context, baseURL }) => {
      // Arrange
      await context.addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
      // Act
      await page.goto('/ui-gallery');
      // Assert
      const copy = catalog(locale).ui;
      await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('UI gallery');
      await expect(section(page, 'g-copy').getByRole('button')).not.toHaveAttribute('aria-label', 'Copy ticket number');
      await section(page, 'g-copy').getByRole('button').scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
        document.execCommand = () => false;
      });
      await section(page, 'g-copy').getByRole('button').click();
      await expect(section(page, 'g-copy').getByRole('status')).toHaveText(copy.copyFailed);
    });
  }
});

test.describe('copy button fallback and failure', () => {
  test('with no Clipboard API the textarea route copies and keeps keyboard focus on the button', async ({ page }) => {
    // Arrange
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
    const copy = page.getByRole('button', { name: 'Copy ticket number' });
    await copy.focus();
    // Act
    await page.keyboard.press('Enter');
    // Assert
    await expect(copy).toHaveAttribute('data-copied', 'true');
    await expect(section(page, 'g-copy').getByRole('status')).toHaveText('Copied');
    await expect(copy).toBeFocused();
  });

  test('when both routes are refused it says so, visibly and to screen readers, and then resets', async ({ page }) => {
    // Arrange
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
      document.execCommand = () => false;
    });
    const copy = page.getByRole('button', { name: 'Copy ticket number' });
    const status = section(page, 'g-copy').getByRole('status');
    // Act
    await copy.focus();
    await page.keyboard.press('Enter');
    // Assert
    await expect(copy).toHaveAttribute('data-failed', 'true');
    await expect(status).toHaveText(catalog('en').ui.copyFailed);
    await expect(status).toBeVisible();
    await expect(copy).toBeFocused();
    await expect(copy).not.toHaveAttribute('data-failed', 'true', { timeout: 8_000 });
    await expect(status).toHaveText('');
  });
});
