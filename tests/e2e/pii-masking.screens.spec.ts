import { expect, type Page } from '@playwright/test';
import { mkdir, rename } from 'node:fs/promises';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * Screenshots + a recorded video of the PII masking flow, for review (docs/screens/pii-masking). Staff pass:
 *   PII_SHOTS=1 AUTH_MOCK_ROLES=admin pnpm exec playwright test --project=desktop tests/e2e/pii-masking.screens.spec.ts
 * Desktop 1440x1000 and phone 390x844. Screenshots are review inputs, never baselines.
 */
test.skip(!process.env.PII_SHOTS, 'set PII_SHOTS=1 (and AUTH_MOCK_ROLES=admin)');
test.use({ actionTimeout: 15_000 });

const DIR = 'docs/screens/pii-masking';
const OTHER = '/bookings?userId=mock-user-0002';
const sizes = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'phone', width: 390, height: 844 },
] as const;

async function openDialog(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Reveal personal details' });
  await expect(async () => {
    if (!(await dialog.isVisible())) await page.getByTestId('reveal-details').first().click();
    await expect(dialog).toBeVisible({ timeout: 800 });
  }).toPass();
  return dialog;
}

for (const size of sizes) {
  test(`masked, reveal dialog, mismatch, revealed, users, log (${size.name})`, async ({ page, request }) => {
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: {} });
    await mkdir(DIR, { recursive: true });
    await page.setViewportSize({ width: size.width, height: size.height });
    const shot = async (name: string) => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${DIR}/${name}-${size.name}.png` });
    };

    await page.goto(OTHER);
    await expect(page.getByTestId('booking-card').first()).toContainText('WONG K** X**');
    await shot('after');

    const dialog = await openDialog(page);
    await shot('after-dialog');
    await dialog.getByLabel("Customer's username").fill('not-the-user');
    await dialog.getByTestId('reason-support_request').check();
    await dialog.getByTestId('reveal-submit').click();
    await expect(dialog.getByTestId('reveal-errors')).toContainText("That username doesn't match");
    await shot('after-mismatch');
    await dialog.getByLabel("Customer's username").fill('wong-kx');
    await dialog.getByTestId('reveal-submit').click();
    await expect(page.getByTestId('reveal-banner')).toBeVisible();
    await expect(page.getByTestId('booking-card').first()).toContainText('WONG KAI XIN');
    await shot('after-revealed');

    await page.goto('/users');
    await expect(page.getByText('a***@e***.com').locator('visible=true').first()).toBeVisible();
    await shot('after-users');

    await page.goto('/bookings/b0000000-0000-4000-8000-000000000015');
    await expect(page.getByTestId('passenger-name')).toContainText('WONG K** X**');
    await shot('after-booking');

    await page.goto('/passengers?userId=mock-user-0002');
    await expect(page.getByTestId('passenger-card').first()).toContainText('WONG K** X**');
    await shot('after-passengers');

    await page.goto('/bookings/b0000000-0000-4000-8000-000000000014');
    await page.getByTestId('repair-ticket').click();
    await expect(page.getByRole('dialog', { name: 'Repair this ticket' })).toBeVisible();
    await shot('after-repair');
    await page.keyboard.press('Escape');

    await page.goto('/withdrawals?userId=mock-user-0002');
    await page.getByRole('button', { name: 'Complete manually' }).first().click();
    await expect(page.getByRole('dialog')).toContainText('******67');
    await page.getByTestId('show-payout-number').scrollIntoViewIfNeeded();
    await shot('after-payout-masked');
    await page.getByTestId('show-payout-number').click();
    await expect(page.getByRole('dialog')).toContainText('91234567');
    await shot('after-payout-shown');
    await page.keyboard.press('Escape');

    // dark theme, same dialog
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(OTHER);
    await openDialog(page);
    await shot('after-dialog-dark');
    await page.keyboard.press('Escape');
    await page.emulateMedia({ colorScheme: 'light' });

    // two attempts are already spent above (one wrong, one right): three more wrong guesses, then the sixth is refused
    await page.goto(OTHER);
    for (let i = 0; i < 3; i++) {
      const d = await openDialog(page);
      await d.getByLabel("Customer's username").fill(`guess-${i}`);
      await d.getByTestId('reason-support_request').check();
      await d.getByTestId('reveal-submit').click();
      await expect(d.getByTestId('reveal-errors')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    const last = await openDialog(page);
    await last.getByLabel("Customer's username").fill('wong-kx');
    await last.getByTestId('reason-support_request').check();
    await last.getByTestId('reveal-submit').click();
    await expect(last.getByTestId('reveal-errors')).toContainText('Try again in');
    await shot('after-ratelimit');
    await page.keyboard.press('Escape');

    // the log, with every kind of entry made above
    await page.goto('/pii-access-log');
    await expect(page.getByText('Wrong username').locator('visible=true').first()).toBeVisible();
    await shot('after-log');
  });
}

test('video: the reveal flow, phone size', async ({ browser, request }) => {
  await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: {} });
  await mkdir(DIR, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: `${DIR}/video-tmp`, size: { width: 390, height: 844 } },
    reducedMotion: 'reduce',
    locale: 'en-SG',
  });
  const page = await context.newPage();
  await page.goto(OTHER);
  await expect(page.getByTestId('booking-card').first()).toContainText('WONG K** X**');
  await page.waitForTimeout(1200);
  const dialog = await openDialog(page);
  await page.waitForTimeout(800);
  await dialog.getByLabel("Customer's username").pressSequentially('wong-k', { delay: 90 });
  await dialog.getByTestId('reason-support_request').check();
  await dialog.getByTestId('reveal-submit').click();
  await expect(dialog.getByTestId('reveal-errors')).toContainText("That username doesn't match");
  await page.waitForTimeout(1500);
  await dialog.getByLabel("Customer's username").fill('wong-kx');
  await dialog.getByTestId('reveal-submit').click();
  await expect(page.getByTestId('booking-card').first()).toContainText('WONG KAI XIN');
  await page.waitForTimeout(2000);
  await page.getByTestId('hide-all').click();
  await expect(page.getByTestId('booking-card').first()).toContainText('WONG K** X**');
  await page.waitForTimeout(1500);
  const video = page.video();
  await context.close();
  await rename(await video!.path(), `${DIR}/reveal-flow.webm`);
});
