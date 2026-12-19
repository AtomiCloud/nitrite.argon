import { type Page } from '@playwright/test';
import { test } from './coverage';
import { pickSavedPassenger, sgtDate } from './helpers';

/**
 * Reference-page screenshots for the PR / plan (docs/screens). Phone shots
 * are viewport-sized (top + scrolled) so the fixed bars sit where a user sees
 * them; desktop shots are full page.
 */
const sizes = [
  { name: 'phone', width: 390, height: 844, full: false },
  { name: 'desktop', width: 1280, height: 860, full: true },
] as const;

async function shot(page: Page, path: string, fullPage: boolean) {
  await page.waitForTimeout(350); // let colour transitions settle
  await page.screenshot({ path, fullPage });
}

for (const s of sizes) {
  test(`reference flow @ ${s.name}`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    const date = sgtDate(3);

    await page.goto(`/schedules?date=${date}&direction=WToJ`);
    await page.locator('[data-testid=slot]').first().waitFor();
    await shot(page, `docs/screens/schedules-${s.name}.png`, s.full);

    await page.locator('[data-testid=slot][data-time="09:30:00"]').getByRole('button').first().click();
    await page.getByRole('dialog').waitFor();
    await shot(page, `docs/screens/price-breakdown-${s.name}.png`, false);
    await page.keyboard.press('Escape');

    await page.goto(`/bookings/purchase?date=${date}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
    await pickSavedPassenger(page, 'TAN AH KOW');
    await shot(page, `docs/screens/checkout-${s.name}.png`, s.full);
    if (!s.full) {
      // a card checkout offers only a free priority boost (a paid one is a wallet debit)
      const boost = page.getByRole('switch', { name: /priority queue/i });
      if ((await boost.count()) > 0) await boost.click();
      await page.getByTestId('card-payment').scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, 160));
      await shot(page, `docs/screens/checkout-${s.name}-bottom.png`, false);
    }

    await page.getByTestId('review').filter({ visible: true }).click();
    await page.getByRole('dialog').waitFor();
    await shot(page, `docs/screens/confirm-${s.name}.png`, false);

    await page.goto(`/schedules?date=${sgtDate(60)}&direction=JToW`);
    await page.locator('[data-testid=slot]').first().waitFor();
    await shot(page, `docs/screens/preorder-${s.name}.png`, false);
  });
}
