import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { ADMIN_RUN } from './helpers';
import { ZINC_URL } from './ports';

/**
 * PII masking. Staff (AUTH_MOCK_ROLES=admin) see another user's names, passports and emails masked; a customer
 * always sees their own data unmasked. Revealing needs the customer's username exactly as they gave it, lives in
 * memory only, and re-masks on expiry, navigation or "Hide now". Run both passes:
 *   AUTH_MOCK_ROLES=admin pnpm exec playwright test tests/e2e/pii-masking.spec.ts   (staff)
 *   pnpm exec playwright test tests/e2e/pii-masking.spec.ts                          (customer)
 */
const OTHER = '/bookings?userId=mock-user-0002';
const WONG = 'WONG KAI XIN';
const WONG_MASKED = 'WONG K** X**';
const PASSPORT_MASKED = 'G55****3C';

async function openReveal(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Reveal personal details' });
  // a dialog that is still closing (Escape, success) must be gone before the next one opens: no reuse of its fields
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // retried: on the dev server a click only works once React has hydrated
  await expect(async () => {
    if (!(await dialog.isVisible())) await page.getByTestId('reveal-details').first().click();
    await expect(dialog).toBeVisible({ timeout: 800 });
  }).toPass();
  return dialog;
}

async function submitReveal(page: Page, username: string, reason = 'support_request') {
  const dialog = await openReveal(page);
  await dialog.getByLabel("Customer's username").fill(username);
  await dialog.getByTestId(`reason-${reason}`).check();
  await dialog.getByTestId('reveal-submit').click();
  return dialog;
}

test.describe('staff', () => {
  test.skip(!ADMIN_RUN, 'needs AUTH_MOCK_ROLES=admin');
  test.beforeEach(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: {} });
  });

  test('another user’s passenger shows masked with a Masked hint; your own stays unmasked', async ({ page }) => {
    // Arrange / Act
    await page.goto(OTHER);
    const row = page.getByTestId('booking-card').first();
    // Assert: masked, with the sr-only hint, and the real values appear nowhere on the page
    await expect(row).toContainText(WONG_MASKED);
    await expect(row).toContainText(PASSPORT_MASKED);
    await expect(row.locator('[data-pii=masked]').first()).toContainText('Masked');
    await expect(page.locator('body')).not.toContainText(WONG);
    await expect(page.locator('body')).not.toContainText('G5550123C');
    // own bookings: unmasked, no hint, no reveal button
    await page.goto('/bookings?userId=mock-user-0001');
    await expect(page.getByTestId('booking-card').filter({ hasText: 'TAN AH KOW' }).first()).toBeVisible();
    await expect(page.locator('[data-pii]')).toHaveCount(0);
    await expect(page.getByTestId('reveal-details')).toHaveCount(0);
  });

  test('validation: an empty submit lists what to fix and focuses the summary', async ({ page }) => {
    await page.goto(OTHER);
    const dialog = await openReveal(page);
    await dialog.getByTestId('reveal-submit').click();
    const summary = dialog.getByTestId('reveal-errors');
    await expect(summary).toBeFocused();
    await expect(summary).toContainText("Enter the customer's username");
    await expect(summary).toContainText('Pick why you need the details');
  });

  test('a wrong username says so, hints nothing, and nothing is revealed', async ({ page }) => {
    await page.goto(OTHER);
    const dialog = await submitReveal(page, 'not-the-user');
    await expect(dialog.getByTestId('reveal-errors')).toContainText("That username doesn't match");
    await expect(dialog).not.toContainText('wong-kx');
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toContainText(WONG);
  });

  test('the exact username reveals that user, in memory only, and "Hide now" masks it again', async ({ page }) => {
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    const banner = page.getByTestId('reveal-banner');
    await expect(banner).toContainText('Full details showing for 1 customer');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    await expect(page.getByTestId('booking-card').first()).toContainText('G5550123C');
    // never in the URL or in any browser storage
    expect(page.url()).not.toContain('wong');
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    expect(stored).not.toContain('WONG');
    expect(stored).not.toContain('G5550123C');
    await banner.getByTestId('hide-all').click();
    await expect(banner).toHaveCount(0);
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
  });

  test('a system clock set BACK cannot keep an expired grant alive or show a late one', async ({ page, request }) => {
    // Arrange: a 1-second grant whose answer is held for 1.8 seconds
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: { ttlSeconds: 1 } });
    await page.clock.install();
    await page.route('**/pii/reveal', async route => {
      const response = await route.fetch();
      await new Promise(r => setTimeout(r, 1800));
      await route.fulfill({ response });
    });
    await page.goto(OTHER);
    const dialog = await submitReveal(page, 'wong-kx');
    // Act: while the answer is in flight the wall clock is corrected 10 minutes BACKWARDS
    await page.waitForTimeout(400);
    await page.clock.setSystemTime(Date.now() - 600_000);
    // Assert: the grant is over by the monotonic clock, so nothing is shown
    await expect(dialog.getByTestId('reveal-errors')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(WONG);
  });

  test('a displayed grant still expires on time after the system clock is set back', async ({ page, request }) => {
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: { ttlSeconds: 3 } });
    await page.clock.install();
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    // the wall clock jumps back 10 minutes: under a wall-clock timer this would add ten minutes to the grant
    await page.clock.setSystemTime(Date.now() - 600_000);
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED, { timeout: 8000 });
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(WONG);
  });

  test('a throttled timer cannot leave a grant on screen: time jumps past the deadline, then the tab is focused', async ({
    page,
    request,
  }) => {
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: { ttlSeconds: 3 } });
    await page.clock.install();
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    // time passes in one jump (a suspended laptop, a throttled background tab): the sweep and the focus check both
    // see the deadline is past
    await page.clock.fastForward(60_000);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
  });

  test('a hidden tab or a page restored from the back-forward cache masks everything again', async ({ page }) => {
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    // the tab is hidden (the user switched away)
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    // still masked on return: nothing comes back by itself
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
    // a reveal again, then the page comes back from the bfcache (pageshow, persisted)
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
  });

  test('a query-only navigation (a filter chip) masks again before anything else shows', async ({ page }) => {
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    await page.getByTestId('status-chip-Completed').click();
    await expect(page).toHaveURL(/status=Completed/);
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
    await expect(page.locator('body')).not.toContainText(WONG);
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
  });

  test('a grant that arrives after its lifetime is discarded, and nothing is shown', async ({ page, request }) => {
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: { ttlSeconds: 2 } });
    // the answer is held for 3 seconds: by the time it reaches the page the 2-second grant is already over
    await page.route('**/pii/reveal', async route => {
      const response = await route.fetch();
      await new Promise(r => setTimeout(r, 3000));
      await route.fulfill({ response });
    });
    await page.goto(OTHER);
    const dialog = await submitReveal(page, 'wong-kx');
    await expect(dialog.getByTestId('reveal-errors')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(WONG);
  });

  test('an answer that arrives after Hide/hidden/navigation cannot put data back', async ({ page }) => {
    await page.route('**/pii/reveal', async route => {
      const response = await route.fetch();
      await new Promise(r => setTimeout(r, 1500));
      await route.fulfill({ response });
    });
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    // while the request is in flight the tab is hidden
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(WONG);
  });

  test('a confirmation dialog never carries the revealed name', async ({ page }) => {
    await page.goto('/passengers?userId=mock-user-0002');
    await submitReveal(page, 'wong-kx');
    const card = page.getByTestId('passenger-card').first();
    await expect(card).toContainText(WONG);
    await card.getByRole('button', { name: /^Delete / }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(WONG_MASKED);
    await expect(dialog).not.toContainText(WONG);
  });

  test('a reveal ends on navigation: coming back shows everything masked', async ({ page }) => {
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    await page.getByRole('link', { name: WONG }).first().click();
    await page.waitForURL(/\/users\/mock-user-0002/);
    await page.goto(OTHER);
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
  });

  test('a reveal re-masks itself when it expires', async ({ page, request }) => {
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: { ttlSeconds: 3 } });
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG);
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED, { timeout: 8000 });
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
  });

  test('the sixth wrong attempt in a window is refused as rate limited', async ({ page }) => {
    await page.goto(OTHER);
    for (let i = 0; i < 5; i++) {
      const dialog = await submitReveal(page, `guess-${i}`);
      await expect(dialog.getByTestId('reveal-errors')).toContainText("That username doesn't match");
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    }
    const dialog = await submitReveal(page, 'wong-kx');
    await expect(dialog.getByTestId('reveal-errors')).toContainText('Too many attempts');
    await expect(page.getByTestId('reveal-banner')).toHaveCount(0);
    // zinc's Retry-After shows as a countdown and switches submit off
    await expect(dialog.getByTestId('reveal-errors')).toContainText(/Try again in \d+:\d{2}/);
    await expect(dialog.getByTestId('reveal-submit')).toBeDisabled();
    // the wait is remembered (in memory) when the dialog is closed and opened again
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const again = await openReveal(page);
    await expect(again.getByTestId('reveal-errors')).toContainText(/Try again in \d+:\d{2}/);
    await expect(again.getByTestId('reveal-submit')).toBeDisabled();
  });

  test('editing the username during a cooldown keeps the cooldown visible and submit off', async ({ page }) => {
    await page.goto(OTHER);
    for (let i = 0; i < 5; i++) {
      const d = await submitReveal(page, `guess-${i}`);
      await expect(d.getByTestId('reveal-errors')).toContainText("That username doesn't match");
      await page.keyboard.press('Escape');
      await expect(d).toBeHidden();
    }
    const dialog = await submitReveal(page, 'wong-kx');
    await expect(dialog.getByTestId('reveal-errors')).toContainText(/Try again in 4:5\d|Try again in 5:00/);
    await dialog.getByLabel("Customer's username").fill('something-else');
    await expect(dialog.getByTestId('reveal-errors')).toContainText(/Try again in \d+:\d{2}/);
    await expect(dialog.getByTestId('reveal-submit')).toBeDisabled();
  });

  test('a customer with more bookings than one reveal covers says the rest stay masked', async ({ page }) => {
    // zinc returns the newest 200 bookings: this answer is cut short and flagged
    await page.route('**/pii/reveal', async route => {
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({ response, json: { ...body, bookings: [], bookingsTruncated: true } });
    });
    await page.goto(OTHER);
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('reveal-banner')).toContainText('Older bookings beyond the newest 200 stay masked');
    await expect(page.getByTestId('reveal-not-included').first()).toBeVisible();
    await expect(page.getByTestId('booking-card').first()).toContainText(WONG_MASKED);
  });

  test('a real name pasted into a delete confirmation is gone when the reveal ends', async ({ page, request }) => {
    await request.post(`${ZINC_URL}/__mock/pii/reset`, { data: { ttlSeconds: 3 } });
    await page.goto('/passengers?userId=mock-user-0002');
    await submitReveal(page, 'wong-kx');
    const card = page.getByTestId('passenger-card').first();
    await expect(card).toContainText(WONG);
    await card.getByRole('button', { name: /^Delete / }).click();
    await page.getByRole('dialog').getByRole('textbox').fill(WONG); // copied from the revealed row
    // the grant ends: the dialog closes with it and nothing typed survives
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 8000 });
    await card.getByRole('button', { name: /^Delete / }).click();
    await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue('');
  });

  test('a completed trip has no ticket for staff until ticket repair access, which needs no username', async ({
    page,
  }) => {
    await page.goto(OTHER);
    const row = page.locator('[data-booking-id="b0000000-0000-4000-8000-000000000014"]');
    await expect(row.getByRole('link', { name: 'View ticket' })).toHaveCount(0);
    await row.getByRole('button', { name: 'Show ticket and passenger' }).click();
    await expect(row.getByRole('link', { name: 'View ticket' })).toHaveAttribute('href', /wong\.pdf/);
    await expect(row).toContainText(WONG);
    // only that one booking was opened: the other rows of the same user stay masked
    await expect(page.locator('[data-booking-id="b0000000-0000-4000-8000-000000000012"]')).toContainText(WONG_MASKED);
    await expect(page.getByTestId('reveal-banner')).toBeVisible();
  });

  test('manual intervention: a staff task shows that booking\u2019s passenger without a username', async ({ page }) => {
    await page.goto('/bookings/b0000000-0000-4000-8000-000000000015');
    await expect(page.getByTestId('passenger-name')).toContainText(WONG_MASKED);
    await page.getByTestId('scoped-access').click();
    await expect(page.getByTestId('passenger-name')).toContainText(WONG);
    await expect(page.getByTestId('reveal-banner')).toContainText('Full details showing');
    await page.getByTestId('hide-all').click();
    await expect(page.getByTestId('passenger-name')).toContainText(WONG_MASKED);
  });

  test('a manual payout shows the real PayNow number only after an audited "Show payout number"', async ({ page }) => {
    await page.goto('/withdrawals?userId=mock-user-0002');
    await expect(page.locator('body')).not.toContainText('91234567');
    await page.getByRole('button', { name: 'Complete manually' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('******67');
    await dialog.getByTestId('show-payout-number').click();
    await expect(dialog).toContainText('91234567');
    // the page-level bar is behind the modal, so the dialog carries its own "Hide now"
    await dialog.getByTestId('inline-hide').click();
    await expect(dialog).toContainText('******67');
    await expect(dialog).not.toContainText('91234567');
  });

  test('focus returns to the row button after Escape, Cancel and a successful reveal', async ({ page }) => {
    await page.goto(OTHER);
    const eye = page.getByTestId('reveal-details').first();
    await openReveal(page);
    await page.keyboard.press('Escape');
    await expect(eye).toBeFocused();
    const dialog = await openReveal(page);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(eye).toBeFocused();
    await submitReveal(page, 'wong-kx');
    // the same spot now holds "Hide details": focus lands there
    await expect(page.getByTestId('hide-details').first()).toBeFocused();
  });

  test('screen readers hear one message when details open and one when they hide again, not the countdown', async ({
    page,
  }) => {
    await page.goto(OTHER);
    await expect(page.getByTestId('reveal-announce')).toHaveText('');
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('reveal-announce')).toHaveText('Full details showing for 1 customer.');
    // the bar itself is not a live region (its countdown would be re-read every second)
    await expect(page.getByTestId('reveal-banner')).not.toHaveAttribute('aria-live', /.+/);
    await page.getByTestId('hide-all').click();
    await expect(page.getByTestId('reveal-announce')).toHaveText('Personal details are hidden again.');
  });

  test('ticket repair: staff replace a completed booking\u2019s ticket without the Tin machine, audited', async ({
    page,
  }) => {
    await page.goto('/bookings/b0000000-0000-4000-8000-000000000014');
    await page.getByTestId('repair-ticket').click();
    const dialog = page.getByRole('dialog', { name: 'Repair this ticket' });
    await dialog.getByRole('button', { name: 'Replace ticket' }).click();
    await expect(dialog).toContainText('Choose the replacement ticket PDF.');
    await dialog.getByLabel('Ticket PDF').setInputFiles({
      name: 'ticket.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 mock'),
    });
    await dialog.getByRole('button', { name: 'Replace ticket' }).click();
    await expect(dialog).toBeHidden();
    await page.goto('/pii-access-log?kind=TicketRepair');
    await expect(page.getByText('Ticket repair').locator('visible=true').first()).toBeVisible();
  });

  test('a reveal carries only a fixed reason code, so the log never holds free text', async ({ page }) => {
    await page.goto(OTHER);
    const dialog = await openReveal(page);
    await dialog.getByLabel("Customer's username").fill('wong-kx');
    await dialog.getByTestId('reason-fraud_review').check();
    await dialog.getByTestId('reveal-submit').click();
    await expect(page.getByTestId('reveal-banner')).toBeVisible();
    await page.goto('/pii-access-log');
    await expect(page.getByText('Fraud review').locator('visible=true').first()).toBeVisible();
  });

  test('the audit kind filter survives typing a customer id, and a pill resets the draft', async ({ page }) => {
    await page.goto('/pii-access-log');
    await page.getByTestId('audit-kinds').getByRole('link', { name: 'Ticket repair' }).click();
    await expect(page).toHaveURL(/kind=TicketRepair/);
    await page.getByLabel('Customer user ID').fill('mock-user-0002');
    await expect(page).toHaveURL(/subjectUserId=mock-user-0002/);
    await expect(page).toHaveURL(/kind=TicketRepair/);
    // another navigation (a pill) shows what the URL says, not the old draft
    await page.getByTestId('audit-kinds').getByRole('link', { name: 'Manual payout' }).click();
    await expect(page).toHaveURL(/kind=ManualPayout/);
    await expect(page.getByLabel('Customer user ID')).toHaveValue('mock-user-0002');
    await page.goto('/pii-access-log?from=2026-02-31&page=99999');
    await expect(page.getByRole('heading', { level: 1, name: 'PII access log' })).toBeVisible();
  });

  test('booking detail: masked passenger and owner email, revealed on request', async ({ page }) => {
    await page.goto('/bookings/b0000000-0000-4000-8000-000000000012');
    await expect(page.getByTestId('passenger-name')).toContainText(WONG_MASKED);
    await expect(page.getByTestId('passenger-passport')).toContainText(PASSPORT_MASKED);
    await expect(page.getByTestId('owner-email')).toContainText('w***@e***.com');
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('passenger-name')).toContainText(WONG);
    await expect(page.getByTestId('owner-email')).toContainText('wong@example.com');
  });

  test('passengers: another user’s passenger is masked, edit waits for the reveal', async ({ page }) => {
    await page.goto('/passengers?userId=mock-user-0002');
    const card = page.getByTestId('passenger-card').first();
    await expect(card).toContainText(WONG_MASKED);
    await expect(card.getByRole('button', { name: /^Edit/ })).toHaveCount(0);
    await submitReveal(page, 'wong-kx');
    await expect(card).toContainText(WONG);
    await expect(card.getByRole('button', { name: /^Edit/ })).toBeVisible();
  });

  test('users: emails are masked in the directory and on the detail page; username stays visible', async ({ page }) => {
    await page.goto('/users');
    await expect(page.getByText('a***@e***.com').locator('visible=true').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText('alice.tan@example.com');
    await expect(page.locator('body')).toContainText('alice-tan');
    await page.goto('/users/u-0002-aaaa-bbbb-cccc');
    await expect(page.getByTestId('user-email')).toContainText('a***@e***.com');
    await submitReveal(page, 'alice-tan');
    await expect(page.getByTestId('user-email')).toContainText('alice.tan@example.com');
  });

  test('the PII access log lists every attempt, ids and usernames only', async ({ page }) => {
    await page.goto(OTHER);
    const dialog = await submitReveal(page, 'nope');
    await expect(dialog.getByTestId('reveal-errors')).toBeVisible();
    await page.keyboard.press('Escape');
    await submitReveal(page, 'wong-kx');
    await expect(page.getByTestId('reveal-banner')).toBeVisible();
    await page.goto('/bookings/b0000000-0000-4000-8000-000000000015');
    await page.getByTestId('scoped-access').click();
    await expect(page.getByTestId('passenger-name')).toContainText(WONG);
    await page.goto('/pii-access-log');
    await expect(page.getByRole('heading', { name: 'PII access log' })).toBeVisible();
    const bookingId = page.getByText('b0000000-0000-4000-8000-000000000015').locator('visible=true');
    await expect(bookingId.first()).toBeVisible();
    await page.goto('/pii-access-log?kind=UsernameReveal');
    await expect(page.getByText('Wrong username').locator('visible=true').first()).toBeVisible();
    await expect(bookingId).toHaveCount(0);
    await page.goto('/pii-access-log');
    await expect(page.getByText('Wrong username').locator('visible=true').first()).toBeVisible();
    await expect(page.getByText('Revealed', { exact: true }).locator('visible=true').first()).toBeVisible();
    await expect(page.getByText('Customer support request').locator('visible=true').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(WONG);
    await page.getByLabel('Customer user ID').fill('somebody-else');
    await expect(page.getByText('Nothing matches these filters')).toBeVisible();
  });

  test('an empty log says what it means', async ({ page }) => {
    await page.goto('/pii-access-log');
    await expect(page.getByText('No reveals yet')).toBeVisible();
  });
});

test.describe('customer', () => {
  test.skip(ADMIN_RUN, 'customer pass: run without AUTH_MOCK_ROLES');

  test('sees their own data unmasked, with no mask hints or reveal buttons', async ({ page }) => {
    await page.goto('/bookings?userId=mock-user-0001');
    await expect(page.getByTestId('booking-card').filter({ hasText: 'TAN AH KOW' }).first()).toContainText('K1234567A');
    await expect(page.locator('[data-pii]')).toHaveCount(0);
    await expect(page.getByTestId('reveal-details')).toHaveCount(0);
    await page.goto('/passengers?userId=mock-user-0001');
    await expect(page.getByTestId('passenger-card').first()).toContainText('K1234567A');
    await expect(page.locator('[data-pii]')).toHaveCount(0);
  });

  test('the PII access log is staff only', async ({ page }) => {
    await page.goto('/pii-access-log');
    await expect(page.getByText('404', { exact: true })).toBeVisible();
    await expect(page.getByText('Customer user ID')).toHaveCount(0);
  });
});
