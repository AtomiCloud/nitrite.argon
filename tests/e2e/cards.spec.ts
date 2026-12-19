import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { ADMIN_RUN, appAlert, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Card page + payment flags (CARD-V1 6.1/6.2). Mock zinc (tests/mock-zinc/cards.mjs) holds the card and the
 * flags; AIRWALLEX_ENV=fake shows the test form instead of the real Airwallex element.
 * Screenshots: docs/screens/cards/.
 */
type CardState = {
  features: Record<string, boolean>;
  card: { status: string; last4: string } | null;
  calls: { method: string; path: string; body?: Record<string, unknown> | null }[];
};

const OFF = {
  cardEnabled: false,
  walletTopUp: false,
  walletWithdrawal: false,
  walletPurchase: false,
  cardBookings: false,
};

async function reset(request: APIRequestContext, body: object = {}) {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: body });
}
const state = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/cards`)).json()) as CardState;

test.beforeEach(async ({ page, request }, info) => {
  await reset(request);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
});
test.afterAll(async ({ request }) => reset(request));

async function shot(page: Page, info: TestInfo, name: string) {
  await mkdir('docs/screens/cards', { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `docs/screens/cards/${name}-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

/** The not-found page: the wallet routes stream behind a loading boundary, so the status is already 200. */
async function expectGone(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByText('404', { exact: true }), path).toBeVisible();
}

async function noOverflow(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(wide).toBe(false);
}

test('shows the saved card, its status and the agreement', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/payment-methods');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your card');
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 4242');
  await expect(page.getByTestId('saved-card')).toContainText('Visa');
  await expect(page.getByTestId('saved-card')).toContainText('Active');
  await expect(page.getByTestId('saved-card')).toContainText('12/31');
  await expect(page.getByTestId('card-agreement')).toContainText('only when our robot has a seat');
  await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
  await noOverflow(page);
  await shot(page, info, 'active');
  expect(errors).toEqual([]);
});

test('adds a card on the hosted page: setup, confirmed intent, back on the return page, complete', async ({
  page,
}, info) => {
  await reset(page.request, { card: null });
  await page.goto('/payment-methods');
  await expect(page.getByTestId('no-card')).toBeVisible();
  await shot(page, info, 'empty');
  await page.getByRole('button', { name: 'Add a card' }).click();
  await expect(page.getByTestId('fake-card-form')).toBeVisible();
  await shot(page, info, 'add-form');
  await page.getByLabel('Test card').selectOption('4242');
  await page.getByTestId('save-card').click();
  // the hosted page sends the customer back here with ?setup=<id>; the page completes it with no body
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 4242');
  const done = page.getByTestId('card-return');
  await expect(done).toHaveAttribute('data-state', 'saved');
  await expect(done.getByTestId('card-return-continue')).toHaveAttribute('href', '/schedules');
  await expect(page.getByTestId('card-form')).toHaveCount(0);
  await expect(page).toHaveURL(/\/payment-methods$/);
  await shot(page, info, 'return-saved');
  const { calls } = await state(page);
  const seq = calls.map(c => `${c.method} ${c.path.replace(/[0-9a-f-]{36}/, ':id')}`);
  expect(seq.slice(0, 2)).toEqual(['GET /api/v1/Card', 'POST /api/v1/Card/setup']);
  const complete = calls.find(c => c.path.endsWith('/complete'));
  expect(complete?.method).toBe('POST');
  expect(complete?.body ?? {}).toEqual({});
});

test('the daily card-try limit says when to try again: local time, in the page language', async ({
  page,
  baseURL,
}, info) => {
  // 2099-01-02 06:41 UTC is 14:41 in Singapore (the e2e time zone): shown as a date and a time
  await reset(page.request, { card: null, setupLimit: { retryAfter: '2099-01-02T06:41:00Z' } });
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Add a card' }).click();
  const error = page.getByTestId('card-error');
  await expect(error).toContainText('You’ve reached today’s limit for adding cards.');
  await expect(error).toContainText('You can try again at Jan 2, 2:41 PM.');
  // zinc's English line is never shown to the customer
  await expect(error).not.toContainText('At most 5 card setups per day');
  await noOverflow(page);
  await shot(page, info, 'setup-limit');
  expect((await state(page)).calls.filter(c => c.path.endsWith('/Card/setup'))).toHaveLength(1);

  for (const [locale, text, time] of [
    ['ms', 'Anda telah mencapai had menambah kad untuk hari ini.', '2:41'],
    ['zh', '你今天添加银行卡的次数已达上限。', '14:41'],
  ] as const) {
    await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
    await page.goto('/payment-methods');
    await page
      .getByRole('button')
      .filter({ hasText: /^(Tambah|添加)/ })
      .first()
      .click();
    await expect(error).toContainText(text);
    await expect(error).toContainText(time);
    await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
    await noOverflow(page);
    await shot(page, info, `setup-limit-${locale}`);
  }
});

test('the daily card-try limit without a retry time still says to try later, not zinc’s English line', async ({
  page,
}) => {
  await reset(page.request, { card: null, setupLimit: {} });
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Add a card' }).click();
  const error = page.getByTestId('card-error');
  await expect(error).toContainText('You’ve reached today’s limit for adding cards. Please try again later.');
  await expect(error).not.toContainText('At most 5');
});

test('a cancelled return says the card was not saved, never completes, and try again starts a new setup', async ({
  page,
}, info) => {
  await reset(page.request, { card: null });
  await page.goto('/payment-methods?setup=00000000-0000-4000-8000-000000000099&cancelled=1&id=int_x&type=SUCCESS_URL');
  const banner = page.getByTestId('card-return');
  await expect(banner).toHaveAttribute('data-state', 'cancelled');
  await expect(banner).toContainText('Card not saved');
  await noOverflow(page);
  await shot(page, info, 'return-cancelled');
  expect((await state(page)).calls.some(c => c.path.endsWith('/complete'))).toBe(false);
  await banner.getByTestId('card-return-retry').click();
  await expect(page.getByTestId('fake-card-form')).toBeVisible();
  await expect(banner).toHaveCount(0);
  expect((await state(page)).calls.filter(c => c.path.endsWith('/Card/setup'))).toHaveLength(1);
});

test('a card the bank could not verify (400) says it could not be saved, and try again works', async ({
  page,
}, info) => {
  await reset(page.request, { card: null, refuse: { status: 400, code: 'consent_not_verified' } });
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Add a card' }).click();
  await page.getByTestId('save-card').click();
  const banner = page.getByTestId('card-return');
  await expect(banner).toHaveAttribute('data-state', 'failed');
  await expect(banner).toContainText('couldn’t save this card');
  await expect(page.getByTestId('no-card')).toBeVisible();
  await noOverflow(page);
  await shot(page, info, 'return-failed');
  // one refusal, no retry loop
  expect((await state(page)).calls.filter(c => c.path.endsWith('/complete'))).toHaveLength(1);
  await reset(page.request, { card: null });
  await banner.getByTestId('card-return-retry').click();
  await expect(page.getByTestId('fake-card-form')).toBeVisible();
});

test('zinc still confirming after the retries: "still confirming" with try again', async ({ page }) => {
  await reset(page.request, { card: null, verifyBeforeActive: 99 });
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Add a card' }).click();
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-loading')).toHaveAttribute('data-kind', 'saving');
  await expect(page.getByTestId('card-return')).toHaveAttribute('data-state', 'pending', { timeout: 15_000 });
  await expect(page.getByTestId('card-return')).toContainText('Still confirming');
  // 1 call + 3 retries
  expect((await state(page)).calls.filter(c => c.path.endsWith('/complete'))).toHaveLength(4);
  await expect(page.getByTestId('card-return-retry')).toBeVisible();
});

test('reloading the return page is safe: completing twice returns the same card', async ({ page }) => {
  await reset(page.request, { card: null });
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Add a card' }).click();
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 4242');
  const complete = (await state(page)).calls.find(c => c.path.endsWith('/complete'));
  const id = complete?.path.match(/Card\/setup\/([^/]+)\/complete/)?.[1];
  expect(id).toBeTruthy();
  // the same return URL again (a reload, the back button): the card is shown, not an error
  await page.goto(`/payment-methods?setup=${id}&id=int_1&type=SUCCESS_URL`);
  await expect(page.getByTestId('card-return')).toHaveAttribute('data-state', 'saved');
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 4242');
});

test('waits for a card that is still confirming, then shows it Active', async ({ page }) => {
  await reset(page.request, { card: null, pollsBeforeActive: 1 });
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Add a card' }).click();
  await page.getByLabel('Test card').selectOption('0002');
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 0002', { timeout: 10_000 });
  await expect(page.getByTestId('saved-card')).toContainText('Active');
});

test('keeps retrying a 409 consent_not_verified until the same setup is verified', async ({ page }) => {
  await reset(page.request, { card: null, verifyBeforeActive: 2 });
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Add a card' }).click();
  await page.getByLabel('Test card').selectOption('0002');
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 0002', { timeout: 15_000 });
  await expect(page.getByTestId('saved-card')).toContainText('Active');
  const { calls } = await state(page);
  const completes = calls.filter(c => c.path.endsWith('/complete'));
  expect(completes).toHaveLength(3);
  expect(new Set(completes.map(c => c.path)).size).toBe(1);
});

test('replaces the card', async ({ page }) => {
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Replace card' }).click();
  await page.getByLabel('Test card').selectOption('0341');
  await page.getByLabel('Brand').selectOption('mastercard');
  await page.getByTestId('save-card').click();
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 0341');
  await expect(page.getByTestId('saved-card')).toContainText('Mastercard');
});

test('a declined card shows the worried seal and the reason, and "I have updated my card" works once', async ({
  page,
}, info) => {
  await reset(page.request, {
    card: { status: 'Invalid', last4: '0002', invalidReason: 'The issuer declined the card (issuer_declined).' },
  });
  await page.goto('/payment-methods');
  const banner = page.getByTestId('card-invalid');
  await expect(banner).toContainText('Your card was declined');
  await expect(page.getByTestId('card-invalid-reason')).toContainText('issuer_declined');
  await expect(page.getByTestId('saved-card')).toContainText('Declined');
  await expect(banner.locator('[data-mood="worried"]')).toHaveCount(1);
  await noOverflow(page);
  await shot(page, info, 'declined');

  await banner.getByRole('button', { name: 'I have updated my card' }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.getByTestId('saved-card')).toContainText('Active');

  // declined again: the one reactivation of this card is spent
  await page.request.post(`${ZINC_URL}/__mock/cards/decline`);
  await page.reload();
  await expect(page.getByTestId('card-invalid')).toContainText('already used this once');
  await expect(page.getByRole('button', { name: 'I have updated my card' })).toHaveCount(0);
  await shot(page, info, 'declined-used-up');
});

test('removes the card after a confirmation', async ({ page }) => {
  await page.goto('/payment-methods');
  await page.getByRole('button', { name: 'Remove card' }).click();
  await expect(page.getByRole('dialog')).toContainText('Remove Visa •••• 4242?');
  await page.getByTestId('confirm-remove').click();
  await expect(page.getByTestId('no-card')).toBeVisible();
  expect((await state(page)).card).toBeNull();
});

test('the card page is a 404 while cards are switched off', async ({ page }) => {
  await reset(page.request, { features: { cardEnabled: false } });
  const res = await page.goto('/payment-methods');
  expect(res?.status()).toBe(404);
});

test('wallet nav and pages disappear when the wallet flags are off', async ({ page }, info) => {
  test.skip(ADMIN_RUN, 'customer view: admins keep the staff wallet tools');
  await page.goto('/profile');
  const mobile = info.project.name === 'mobile';
  const nav = mobile
    ? page.getByRole('navigation', { name: 'Main navigation' }).last()
    : page.getByRole('navigation', { name: 'Main navigation' }).first();
  await expect(nav.getByRole('link', { name: 'Wallet' })).toBeVisible();

  await reset(page.request, { features: OFF });
  await page.goto('/profile');
  await expect(page.getByRole('link', { name: 'Wallet' })).toHaveCount(0);
  await expect(page.getByText('Balance', { exact: true })).toHaveCount(0);
  await expect(page.locator('a[href^="/withdrawals"]')).toHaveCount(0);
  await expect(page.locator('a[href="/payment-methods"]')).toHaveCount(0);
  for (const path of [
    '/wallets/w-0001',
    '/wallets/deposit',
    '/wallets/deposit/success',
    '/withdrawals',
    '/withdrawals/wd-pending',
  ]) {
    await expectGone(page, path);
  }
  await shot(page, info, 'wallet-hidden-404');
});

test('only the flags that are on stay: top-up off hides Add money, keeps Withdraw', async ({ page }) => {
  await reset(page.request, { features: { walletTopUp: false } });
  await page.goto('/wallets/w-0001');
  await expect(page.getByRole('link', { name: 'Add money' })).toHaveCount(0);
  await expect(page.locator('a[href="/withdrawals"]').first()).toBeVisible();
  await expectGone(page, '/wallets/deposit');
});

test('Payment methods is reachable from the account menu', async ({ page }, info) => {
  await page.goto('/profile');
  await page
    .getByRole('button', { name: /open menu|account/i })
    .first()
    .click();
  const link = page.getByRole('link', { name: 'Payment methods' });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/payment-methods$/);
  await shot(page, info, 'via-menu');
});

test('checkout does not offer a wallet purchase while zinc has it switched off (ARGON-R9-03)', async ({ page }) => {
  await reset(page.request, { features: { walletPurchase: false } });
  await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
  // card bookings are on, so the card is the only way to pay
  await expect(page.getByTestId('card-payment')).toBeVisible();
  await expect(page.getByTestId('wallet-card')).toHaveCount(0);
  await expect(page.getByTestId('method-wallet')).toHaveCount(0);
  // with the card off too there is nothing to pay with
  await reset(page.request, { features: { walletPurchase: false, cardBookings: false } });
  await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
  await expect(page.getByTestId('booking-off')).toBeVisible();
  await expect(page.getByTestId('review').filter({ visible: true })).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('buying for yourself never offers the wallet, even with the wallet-purchase flag on (admin too)', async ({
  page,
}) => {
  // the mock starts with every wallet flag on
  await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
  await expect(page.getByTestId('booking-off')).toHaveCount(0);
  await expect(page.getByTestId('card-payment')).toBeVisible();
  await expect(page.getByTestId('method-wallet')).toHaveCount(0);
  await expect(page.getByTestId('wallet-card')).toHaveCount(0);
  await expect(page.getByTestId('review').filter({ visible: true })).toBeEnabled();
  // even with card bookings off there is no wallet fallback for yourself
  await reset(page.request, { features: { cardBookings: false } });
  await page.goto(`/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`);
  await expect(page.getByTestId('booking-off')).toBeVisible();
  await expect(page.getByTestId('method-wallet')).toHaveCount(0);
  await expect(page.getByTestId('wallet-card')).toHaveCount(0);
});

test.describe('decline email landing /card/updated (ARGON-R9-02)', () => {
  const declined = { card: { status: 'Invalid', last4: '4242', canReactivate: true } };

  test('opening the link only previews the card; nothing is reactivated until the button is pressed', async ({
    page,
  }) => {
    await reset(page.request, declined);
    const res = await page.goto('/card/updated?t=mock-email-token');
    expect(res?.status()).toBe(200);
    await expect(page.getByTestId('landing-card')).toContainText('4242');
    const before = await state(page);
    expect(before.card?.status).toBe('Invalid');
    expect(before.calls.some(c => c.method === 'POST' && c.path.endsWith('/Card/reactivate'))).toBe(false);

    await page.getByTestId('landing-confirm').click();
    await expect(page.getByTestId('landing-done')).toBeVisible();
    const after = await state(page);
    expect(after.card?.status).toBe('Active');
    const posts = after.calls.filter(c => c.method === 'POST' && c.path.endsWith('/Card/reactivate'));
    expect(posts).toHaveLength(1);
  });

  test('a link without its code says so and offers no button', async ({ page }) => {
    await reset(page.request, declined);
    await page.goto('/card/updated');
    await expect(page.getByTestId('landing-no-token')).toBeVisible();
    await expect(page.getByTestId('landing-confirm')).toHaveCount(0);
  });

  test('a link zinc no longer accepts shows the problem, not a confirm button', async ({ page }) => {
    await reset(page.request, declined);
    await page.goto('/card/updated?t=stale');
    // the Next.js route announcer is also role=alert, and is briefly present: pick the page's own alert
    await expect(appAlert(page).filter({ hasText: 'not valid any more' })).toBeVisible();
    await expect(page.getByTestId('landing-confirm')).toHaveCount(0);
    expect((await state(page)).card?.status).toBe('Invalid');
  });

  test('is a 404 while cards are switched off', async ({ page }) => {
    await reset(page.request, { features: OFF });
    const res = await page.goto('/card/updated?t=mock-email-token');
    expect(res?.status()).toBe(404);
  });
});

test('the card shows its brand mark, a quiet mask and a destructive Remove with a named confirm', async ({ page }) => {
  await page.goto('/payment-methods');
  const saved = page.getByTestId('saved-card');
  await expect(saved.locator('[data-brand=visa]')).toBeVisible();
  await expect(page.getByTestId('card-last4')).toHaveText('•••• 4242');
  await expect(page.getByTestId('card-expiring-soon')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove card' })).toHaveClass(/text-destructive/);
});

test('a card that expires within 30 days gets an amber replace-it line', async ({ page, request }) => {
  const now = new Date();
  await reset(request, { card: { expMonth: now.getMonth() + 1, expYear: now.getFullYear() } });
  await page.goto('/payment-methods');
  await expect(page.getByTestId('card-expiring-soon')).toContainText('replace it before your trip');
  await reset(request);
});
