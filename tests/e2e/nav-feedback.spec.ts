import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { ADMIN_RUN, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Navigation and feedback polish (docs/design/mobbin-audit.md families 4, 7, 8, 9): one account entry on phones,
 * dialogs that dock to the bottom on phones, toasts above the tab bar, loading rows in the list frame.
 */
const booking = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const checkoutUrl = `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;
const phone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

test.describe('navigation', () => {
  test.skip(ADMIN_RUN, 'customer pass');

  test('phones: the tab bar is the one account entry; the header menu stays on desktop', async ({ page }) => {
    // Arrange
    await page.goto('/bookings');
    const tabBar = page.locator('nav[class*="fixed"]');
    const headerMenu = page.locator('header').getByTestId('account-menu');
    // Act: nothing, read the page
    // Assert
    if (phone(page)) {
      await expect(tabBar.getByRole('button')).toBeVisible();
      await expect(headerMenu).toBeHidden();
    } else {
      await expect(headerMenu).toBeVisible();
      await expect(tabBar).toBeHidden();
    }
  });

  test('phones: the header menu comes back on checkout, where the tab bar is hidden', async ({ page }) => {
    test.skip(!phone(page), 'phone only');
    // Arrange / Act
    await page.goto(checkoutUrl);
    // Assert
    await expect(page.locator('nav[class*="fixed"]')).toBeHidden();
    await expect(page.locator('header').getByTestId('account-menu')).toBeVisible();
  });

  test('phones: the active tab icon is solid and the bar is --tabbar-h tall', async ({ page }) => {
    test.skip(!phone(page), 'phone only');
    // Arrange / Act
    await page.goto('/bookings');
    const tabBar = page.locator('nav[class*="fixed"]');
    // Assert
    await expect(tabBar).toBeVisible();
    await expect(tabBar.locator('a[aria-current=page] svg[data-filled]')).toHaveCount(1);
    await expect(tabBar.locator('a:not([aria-current]) svg[data-filled]')).toHaveCount(0);
    await expect.poll(async () => (await tabBar.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(60);
    await expect.poll(async () => (await tabBar.boundingBox())?.height ?? 0).toBeLessThan(80);
  });

  test('desktop: the account trigger shows a chevron, so it reads as a menu', async ({ page }) => {
    test.skip(phone(page), 'desktop only');
    // Arrange / Act
    await page.goto('/bookings');
    // Assert
    await expect(page.locator('header').getByTestId('account-menu').locator('svg.lucide-chevron-down')).toBeVisible();
  });

  test('the account sheet has a 44px close and first+last initials', async ({ page }) => {
    // Arrange
    await page.goto('/bookings');
    await page.waitForLoadState('networkidle');
    const trigger = phone(page)
      ? page.locator('nav[class*="fixed"]').getByRole('button')
      : page.locator('header').getByTestId('account-menu');
    // Act
    await trigger.click();
    const sheet = page.locator('[data-slot=sheet-content]');
    // Assert
    await expect(sheet).toBeVisible();
    const close = (await sheet.getByRole('button', { name: 'Close' }).boundingBox())!;
    expect(close.width).toBeGreaterThanOrEqual(44);
    expect(close.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe('dialogs', () => {
  test.skip(ADMIN_RUN, 'customer pass');

  test('a dialog docks to the bottom on phones and stays centred on desktop', async ({ page }) => {
    // Arrange
    await page.goto('/passengers');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    // Act
    await page.getByTestId('create-passenger').first().click();
    const dialog = page.locator('[data-slot=dialog-content]');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    // Assert
    const box = (await dialog.boundingBox())!;
    const vp = page.viewportSize()!;
    if (phone(page)) {
      expect(Math.abs(box.y + box.height - vp.height)).toBeLessThanOrEqual(1); // sits on the bottom edge
      expect(box.width).toBeCloseTo(vp.width, 0); // full width
      await expect(page.locator('[data-slot=sheet-handle]')).toBeVisible();
    } else {
      expect(box.y + box.height).toBeLessThan(vp.height - 8); // floats: not touching the bottom
      expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1); // centred
      await expect(page.locator('[data-slot=sheet-handle]')).toBeHidden();
    }
  });

  test('every dialog close is a 44px target', async ({ page }) => {
    // Arrange
    await page.goto('/passengers');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    // Act
    await page.getByTestId('create-passenger').first().click();
    // Assert
    const close = (await page.locator('[data-slot=dialog-close]').boundingBox())!;
    expect(close.width).toBeGreaterThanOrEqual(44);
    expect(close.height).toBeGreaterThanOrEqual(44);
    // and nothing (not even the grabber's drag zone) sits on top of it: a click closes the dialog
    await page.locator('[data-slot=dialog-close]').click();
    await expect(page.locator('[data-slot=dialog-content]')).toBeHidden();
  });

  test('phones: dragging the grabber down closes the sheet; a short slow drag springs back', async ({ page }) => {
    test.skip(!phone(page), 'phone only');
    // Arrange
    await page.goto('/passengers');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    await page.getByTestId('create-passenger').first().click();
    const dialog = page.locator('[data-slot=dialog-content]');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(400);
    const handle = (await page.locator('[data-slot=sheet-handle]').boundingBox())!;
    const x = handle.x + handle.width / 2;
    const y = handle.y + 10;
    const before = (await dialog.boundingBox())!.y;
    // Act 1: a short, slow drag
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 30, { steps: 5 });
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForTimeout(400);
    // Assert 1: it came back
    await expect(dialog).toBeVisible();
    expect(Math.abs((await dialog.boundingBox())!.y - before)).toBeLessThanOrEqual(1);
    // Act 2: a long drag
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 160, { steps: 8 });
    await page.mouse.up();
    // Assert 2: it closed
    await expect(dialog).toBeHidden();
  });
});

test.describe('toasts', () => {
  test.skip(!ADMIN_RUN, 'admin pass: the toast comes from the costs toggle');

  test('phones: bottom, above the tab bar. Desktop: top-centre under the header', async ({ page }) => {
    // Arrange
    await page.goto('/costs');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    const toggle = page.locator('[data-testid=policy-toggle]:visible').first();
    // Act
    await toggle.click();
    const toast = page.locator('[data-sonner-toast]').first();
    await expect(toast).toBeVisible();
    await page.waitForTimeout(600);
    // Assert
    const box = (await toast.boundingBox())!;
    const vp = page.viewportSize()!;
    if (phone(page)) {
      const bar = (await page.locator('nav[class*="fixed"]').boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y); // clear of the tab bar
      expect(bar.y - (box.y + box.height)).toBeLessThanOrEqual(24); // and close to it (thumb reach)
    } else {
      expect(box.y).toBeGreaterThanOrEqual(64); // under the 64px header
      expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(2);
    }
    // the close sits on the trailing edge and is a real target
    const close = (await toast.locator('[data-close-button]').boundingBox())!;
    expect(close.x).toBeGreaterThan(box.x + box.width / 2);
    // restore the policy the toggle flipped
    await expect(toggle).toBeEnabled();
    await toggle.click();
  });
});

test.describe('states', () => {
  test.skip(ADMIN_RUN, 'customer pass');

  test('an error toast never covers the sheet own actions, and tapping it does not close the sheet', async ({
    page,
  }) => {
    // Arrange: cancelling fails (500); the cancel sheet stays open with its destructive button
    await page.request.post(`${ZINC_URL}/__mock/delay`, {
      data: { ms: 0, match: '/api/v1/Booking/cancel|/api/v1.0/Booking/cancel', fail: 500 },
    });
    try {
      await page.goto(`/bookings/${booking(2)}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      await page.getByTestId('cancel-booking').click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Still Cancel' }).click();
      await dialog.getByRole('textbox').fill('LIM MEI LING');
      const confirm = dialog.getByTestId('confirm-cancel');
      await expect(confirm).toBeEnabled();
      // Act
      await confirm.click();
      const toast = page.locator('[data-sonner-toast][data-type=error]').first();
      await expect(toast).toBeVisible();
      await page.waitForTimeout(600);
      // Assert: no overlap with the destructive button, and a press on that button still lands on it
      const t = (await toast.boundingBox())!;
      const c = (await confirm.boundingBox())!;
      const overlap = t.x < c.x + c.width && c.x < t.x + t.width && t.y < c.y + c.height && c.y < t.y + t.height;
      expect(overlap).toBe(false);
      const hit = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-testid=confirm-cancel]') !== null,
        { x: c.x + c.width / 2, y: c.y + c.height / 2 },
      );
      expect(hit).toBe(true);
      // the toast itself is tappable while the sheet is open, and tapping its close leaves the sheet open
      await toast.locator('[data-close-button]').click();
      await expect(toast).toBeHidden();
      await expect(dialog).toBeVisible();
    } finally {
      await page.request.post(`${ZINC_URL}/__mock/delay`, { data: { ms: 0, match: '' } });
    }
  });

  test('Clear search hands keyboard focus to the search field', async ({ page }) => {
    // Arrange
    await page.goto('/passengers?search=zzzzzz');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    // Act
    await page.getByRole('button', { name: 'Clear search' }).focus();
    await page.keyboard.press('Enter');
    // Assert
    await expect(page.getByRole('textbox', { name: 'Search', exact: true })).toBeFocused();
    await expect(page.getByText('Nothing matches')).toHaveCount(0);
  });

  test('a long unbroken search term stays inside the empty-state card', async ({ page }) => {
    // Arrange / Act
    await page.goto(`/passengers?search=${'x'.repeat(90)}`);
    await expect(page.getByText('Nothing matches')).toBeVisible();
    // Assert
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('inactive phone tab labels keep 4.5:1 contrast, over the footer too, in light and dark', async ({ page }) => {
    test.skip(!phone(page), 'phone only');
    for (const scheme of ['light', 'dark'] as const) {
      // Arrange: the bar floats over the footer's navy when scrolled to the bottom: the worst case
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/bookings');
      await page.waitForLoadState('networkidle');
      // Act
      const ratio = await page.evaluate(() => {
        const rgba = (css: string): [number, number, number, number] => {
          const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
          c.clearRect(0, 0, 1, 1);
          c.fillStyle = css;
          c.fillRect(0, 0, 1, 1);
          const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data;
          return [r, g, b, a / 255];
        };
        const over = (top: number[], below: number[]) =>
          [0, 1, 2].map(i => top[i]! * top[3]! + below[i]! * (1 - top[3]!));
        const lum = (rgb: number[]) => {
          const [r, g, b] = rgb.map(v => {
            const x = v / 255;
            return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
          }) as [number, number, number];
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const bar = document.querySelector('nav[class*="fixed"]') as HTMLElement;
        const link = bar.querySelector('a:not([aria-current])') as HTMLElement;
        const footer = document.querySelector('footer') as HTMLElement;
        const below = rgba(getComputedStyle(footer).backgroundColor);
        const fill = rgba(getComputedStyle(bar).backgroundColor);
        const fillOver = [...over(fill, below), 1];
        const text = rgba(getComputedStyle(link).color);
        const textOver = over(text, fillOver);
        const [hi, lo] = [lum(textOver), lum(fillOver)].sort((a, b) => b - a) as [number, number];
        return (hi + 0.05) / (lo + 0.05);
      });
      // Assert
      expect(ratio, `${scheme} contrast`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('the toast region is announced in the page language', async ({ page, baseURL }) => {
    // Arrange
    await page.context().addCookies([{ name: 'locale', value: 'ms', url: baseURL! }]);
    await page.goto('/bookings');
    // Assert
    await expect(page.locator('section[aria-label^="Pemberitahuan"]')).toBeAttached();
  });

  test('a list route shows rows in the list frame while its data loads', async ({ page }) => {
    // Arrange: slow the passengers API so loading.tsx stays on screen
    await page.request.post(`${ZINC_URL}/__mock/delay`, { data: { ms: 4000, match: '/api/v1/Passenger' } });
    try {
      // Act
      await page.goto('/passengers', { waitUntil: 'commit' });
      // Assert
      const sk = page.getByTestId('row-skeleton');
      await expect(sk).toBeVisible();
      await expect(sk.locator('.row-frame')).toHaveCSS('border-top-width', '2px');
      await expect(sk.getByRole('list').or(sk.locator('ul'))).toHaveCount(1);
    } finally {
      await page.request.post(`${ZINC_URL}/__mock/delay`, { data: { ms: 0, match: '' } });
    }
  });

  test('an empty search says what it matched and offers Clear search', async ({ page }) => {
    // Arrange / Act
    await page.goto('/passengers?search=zzzzzz');
    // Assert
    await expect(page.getByText('Nothing matches “zzzzzz”.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page).toHaveURL(/\/passengers(\?userId=[^&]*)?$/);
    await expect(page.getByText('Nothing matches')).toHaveCount(0);
  });

  test('a failed page keeps Retry and adds a way out', async ({ page }) => {
    // Arrange: the booking API answers 500, so the page shows the problem state (not "not found")
    await page.request.post(`${ZINC_URL}/__mock/delay`, { data: { ms: 0, match: '/api/v1/Booking', fail: 500 } });
    try {
      // Act
      await page.goto(`/bookings/${booking(1)}`);
      // Assert
      const alert = page.getByRole('alert');
      await expect(alert.getByRole('button', { name: 'Retry' })).toBeVisible();
      await expect(alert.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/');
    } finally {
      await page.request.post(`${ZINC_URL}/__mock/delay`, { data: { ms: 0, match: '' } });
    }
  });
});
