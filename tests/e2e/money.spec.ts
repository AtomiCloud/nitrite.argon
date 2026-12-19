import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { mkdir } from 'node:fs/promises';
import { ZINC_URL } from './ports';

const admin = (process.env.AUTH_MOCK_ROLES ?? '').split(',').includes('admin');
const owner = (process.env.AUTH_MOCK_ROLES ?? '').split(',').some(r => r.toLowerCase() === 'owner');
const zinc = process.env.MONEY_TEST_ZINC_URL ?? ZINC_URL;
test.beforeEach(async ({ page, request }, testInfo) => {
  const account = await (await request.get(`${zinc}/api/v1/User/mock-user-0001`)).json();
  await request.post(`${zinc}/__money/reset`, { data: { balance: account.wallet.usable } });
  await page.setViewportSize(
    testInfo.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
  await page.addInitScript(() => {
    Object.assign(window, {
      Airwallex: {
        init() {},
        redirectToCheckout(options: unknown) {
          Object.assign(window, { __checkout: options });
        },
      },
    });
  });
});
async function screen(page: Page, name: string, project: string) {
  await mkdir('docs/screens/b', { recursive: true });
  await page.screenshot({
    path: `docs/screens/b/${project}-${name}.png`,
    fullPage: !name.startsWith('small-'),
    animations: 'disabled',
  });
}

test('every money route renders without overflow and has phone/desktop evidence', async ({ page }, info) => {
  // The shard may start here with a cold dev server. Allow for compiling and
  // capturing all 12 customer pages (13 for staff) in this single test.
  test.slow();
  const routes = [
    ...(admin ? ['/wallets'] : []),
    '/wallets/w-0001',
    '/wallets/deposit',
    '/wallets/deposit/success',
    '/wallets/deposit/cancel',
    '/wallets/deposit/failed',
    '/withdrawals',
    '/withdrawals/wd-processing',
    '/withdrawals/wd-completed',
    '/withdrawals/wd-rmi-card',
    '/withdrawals/wd-rmi-paynow',
    '/transactions',
    '/transactions/tx-deposit',
  ];
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && m.text().includes('MISSING_MESSAGE')) errors.push(m.text());
  });
  for (const route of routes) {
    await page.goto(route);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('MISSING_MESSAGE');
    await expect(page.locator('body')).not.toContainText('Service unavailable');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await screen(page, route.slice(1).replaceAll('/', '-'), info.project.name);
  }
  expect(errors).toEqual([]);
});

test('wallet search is admin-only; regular users cannot see staff controls', async ({ page }) => {
  await page.goto('/wallets');
  if (admin) {
    await expect(page.getByRole('heading', { name: 'Wallets', exact: true })).toBeVisible();
    await page.getByLabel('Search', { exact: true }).fill('nobody');
    await expect(page.getByText('Wallets not found')).toBeVisible();
  } else await expect(page.getByRole('heading', { name: /not found/i })).toBeVisible();
  await page.goto('/wallets/w-0001');
  await expect(page.getByRole('button', { name: 'Add Usable Balance' })).toHaveCount(admin ? 1 : 0);
  await page.goto('/transactions/tx-deposit');
  await expect(page.getByRole('link', { name: 'User', exact: true })).toHaveCount(admin ? 1 : 0);
});

test('deposit keypad keeps edits private until confirm; checkout uses demo and exact SGD request', async ({
  page,
  request,
}, info) => {
  await page.goto('/wallets/deposit');
  await page.getByRole('button', { name: 'Deposit amount', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Clear', exact: true }).click();
  await page.keyboard.type('499');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Continue to checkout' })).toBeDisabled();
  await page.getByRole('button', { name: 'Deposit amount', exact: true }).click();
  await page.keyboard.type('9');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Deposit amount', exact: true })).toContainText('4.99');
  await page.getByRole('button', { name: '$25.00', exact: true }).click();
  const account = await (await request.get(`${zinc}/api/v1/User/mock-user-0001`)).json();
  await expect(
    page.getByText(
      new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(account.wallet.usable + 25),
      { exact: true },
    ),
  ).toBeVisible();
  await screen(page, 'deposit-ready', info.project.name);
  await expect(page.getByRole('button', { name: 'Continue to checkout' })).toBeEnabled();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await expect.poll(() => page.evaluate(() => Object.prototype.hasOwnProperty.call(window, '__checkout'))).toBe(true);
  const checkout = await page.evaluate(() => Reflect.get(window, '__checkout'));
  expect(checkout).toMatchObject({
    env: 'demo',
    intent_id: 'int_sandbox',
    client_secret: 'sandbox-client-secret',
    currency: 'SGD',
  });
  expect(checkout.successUrl).toBe(`${new URL(page.url()).origin}/wallets/deposit/success`);
  const records = await (await request.get(`${zinc}/__money/requests`)).json();
  const payment = records.find((r: { path: string }) => r.path.includes('/Payment/'));
  expect(payment.body).toEqual({ amount: 25, currency: 'SGD' });
  expect(payment.authorized).toBe(true);
  expect(payment.query).toEqual({ userId: 'mock-user-0001' });
});

test('withdrawal preview, pool limit, PayNow fallback relock and review-before-submit', async ({
  page,
  request,
}, info) => {
  await page.goto('/withdrawals');
  await page.getByRole('button', { name: 'Make a Withdrawal', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Up to.*35.00 refundable/)).toBeVisible();
  await dialog.getByLabel('Amount', { exact: true }).fill('10');
  await expect(dialog.getByText(/You'll receive:.*9.10/)).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /PayNow/ })).toBeDisabled();
  await dialog.getByLabel('Amount', { exact: true }).fill('40');
  await expect(dialog.getByRole('radio', { name: /PayNow/ })).toBeEnabled();
  await dialog.getByRole('radio', { name: /PayNow/ }).check();
  await dialog.getByLabel('8-digit PayNow mobile number', { exact: true }).fill('91234567');
  await dialog.getByLabel('Amount', { exact: true }).fill('10');
  await expect(dialog.getByRole('radio', { name: /Refund to card/ })).toBeChecked();
  await expect(dialog.getByLabel('8-digit PayNow mobile number', { exact: true })).toHaveCount(0);
  await screen(page, 'withdrawal-create', info.project.name);
  await dialog.getByRole('button', { name: 'Review withdrawal' }).click();
  await expect(dialog.getByRole('button', { name: 'Request Withdrawal' })).toBeVisible();
  let records = await (await request.get(`${zinc}/__money/requests`)).json();
  expect(
    records.some(
      (r: { method: string; path: string }) => r.method === 'POST' && /Withdrawal\/mock-user-0001$/.test(r.path),
    ),
  ).toBe(false);
  await dialog.getByRole('button', { name: 'Request Withdrawal' }).click();
  await expect(dialog).toBeHidden();
  records = await (await request.get(`${zinc}/__money/requests`)).json();
  const created = records.find(
    (r: { method: string; body?: { method: string } }) => r.method === 'POST' && r.body?.method === 'CardRefund',
  );
  expect(created.body).toEqual({ amount: 10, method: 'CardRefund' });
});

test('URL search and pagination stay client-side; date/type filters reach zinc', async ({ page, request }) => {
  await page.goto('/withdrawals?page=999');
  await expect(page.getByText(/Showing 21–24 of 24/)).toBeVisible();
  let records = await (await request.get(`${zinc}/__money/requests`)).json();
  const before = records.filter((r: { path: string }) => /\/Withdrawal\?/.test(r.path)).length;
  await page.getByLabel('Search', { exact: true }).fill('wd-rmi');
  await expect(page).toHaveURL(/search=wd-rmi/);
  await expect(page.getByText(/Showing/)).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'View Details' })).toHaveCount(2);
  records = await (await request.get(`${zinc}/__money/requests`)).json();
  expect(records.filter((r: { path: string }) => /\/Withdrawal\?/.test(r.path)).length).toBe(before);
  await page.goto('/transactions?after=01-12-2026&before=31-12-2026&transactionType=Deposit');
  await expect(page.getByRole('button', { name: /^Date range / })).toContainText('1 Dec 2026 – 31 Dec 2026');
  await expect(page.getByLabel('Transaction Type', { exact: true })).toHaveText('Deposit');
  records = await (await request.get(`${zinc}/__money/requests`)).json();
  expect(records.find((r: { path: string; query: unknown }) => r.path.includes('/Transaction?')).query).toMatchObject({
    After: '01-12-2026',
    Before: '31-12-2026',
    TransactionType: 'Deposit',
    ...(!admin ? { userId: 'mock-user-0001' } : {}),
  });
});

test('owner export downloads CSV through authenticated proxy', async ({ page }) => {
  await page.goto('/withdrawals');
  if (!owner) {
    await expect(page.getByRole('button', { name: 'Export CSV' })).toHaveCount(0);
    return;
  }
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toBe('withdrawals-sandbox.csv');
});

test('manual intervention and manual receipt gates preserve method-specific actions', async ({
  page,
  request,
}, info) => {
  test.skip(!admin, 'Staff actions are tested in the admin run');
  await page.goto('/withdrawals/wd-rmi-card');
  await expect(page.getByRole('button', { name: 'Force complete', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Complete manually (paid by hand)' }).click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Confirm the user received exactly:.*9.10/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Confirm', exact: true })).toBeDisabled();
  await screen(page, 'withdrawal-manual-receipt', info.project.name);
  await dialog.getByLabel(/receipt/).setInputFiles({
    name: 'receipt.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6jAAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await expect(dialog.getByRole('button', { name: 'Confirm', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).toBeHidden();
  const records = await (await request.get(`${zinc}/__money/requests`)).json();
  const complete = records.find((r: { path: string }) => r.path.includes('/wd-rmi-card/complete'));
  expect(complete.contentType).toContain('multipart/form-data; boundary=');
  expect(complete.body.multipart).toContain('receipt.png');
  await page.goto('/withdrawals/wd-rmi-paynow');
  await expect(page.getByRole('button', { name: 'Force complete', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Requeue', exact: true }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/paid twice/)).toBeVisible();
  await screen(page, 'withdrawal-requeue', info.project.name);
});

test('withdrawal policy blocks empty card pools and unavailable methods', async ({ page, request }) => {
  await request.post(`${zinc}/__money/reset`, { data: { pool: 0 } });
  await page.goto('/withdrawals');
  await page.getByRole('button', { name: 'Make a Withdrawal', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/You have no refundable card payments/)).toBeVisible();
  await dialog.getByLabel('Amount', { exact: true }).fill('10');
  await expect(dialog.getByRole('button', { name: 'Review withdrawal' })).toBeDisabled();
  await request.post(`${zinc}/__money/reset`, {
    data: { settings: { cardRefundEnabled: false, payNowMode: 'Disabled', sweepEnabled: false } },
  });
  await page.reload();
  await page.getByRole('button', { name: 'Make a Withdrawal', exact: true }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Withdrawals are currently unavailable. Please try again later.')).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /PayNow/ })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Review withdrawal' })).toBeDisabled();
});

test('failed refundable-pool lookup blocks card submission', async ({ page }) => {
  await page.route('**/api/zinc/api/v1.0/Withdrawal/refundable/**', route =>
    route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'unavailable', title: 'Unavailable', status: 503 }),
    }),
  );
  await page.goto('/withdrawals');
  await page.getByRole('button', { name: 'Make a Withdrawal', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByText('We could not check how much is refundable to your cards. Please try again later.'),
  ).toBeVisible();
  await dialog.getByLabel('Amount', { exact: true }).fill('10');
  await expect(dialog.getByRole('button', { name: 'Review withdrawal' })).toBeDisabled();
});

test('PayNow sends the validated number; cancellation retains a note', async ({ page, request }) => {
  await request.post(`${zinc}/__money/reset`, { data: { pool: 20 } });
  await page.goto('/withdrawals');
  await page.getByRole('button', { name: 'Make a Withdrawal', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Up to.*20.00 refundable/)).toBeVisible();
  await dialog.getByLabel('Amount', { exact: true }).fill('30');
  await expect(dialog.getByText('Amount must be within what is refundable to your cards')).toBeVisible();
  await dialog.getByRole('radio', { name: /PayNow/ }).check();
  await dialog.getByLabel('8-digit PayNow mobile number', { exact: true }).fill('9123456');
  await expect(dialog.getByRole('button', { name: 'Review withdrawal' })).toBeDisabled();
  await dialog.getByLabel('8-digit PayNow mobile number', { exact: true }).fill('91234567');
  await dialog.getByRole('button', { name: 'Review withdrawal' }).click();
  await dialog.getByRole('button', { name: 'Request Withdrawal' }).click();
  await expect(dialog).toBeHidden();
  const records = await (await request.get(`${zinc}/__money/requests`)).json();
  expect(records.find((r: { body?: { method: string } }) => r.body?.method === 'PayNow').body).toEqual({
    amount: 30,
    payNowNumber: '91234567',
    method: 'PayNow',
  });
  await page.goto('/withdrawals/wd-pending');
  await page.getByRole('button', { name: 'Cancel withdrawal', exact: true }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Notes').fill('Changed travel plans');
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
});

test('staff adjustments, pool-shrank errors and missing-fee receipt gate', async ({ page, request }) => {
  test.skip(!admin, 'Staff actions require admin');
  await page.goto('/wallets/w-0001');
  for (const trigger of ['Add Usable Balance', 'Deduct Usable Balance', 'Give Promo Credits']) {
    await page.getByRole('button', { name: trigger, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Amount', { exact: true }).fill('2.5');
    await dialog.getByLabel('Description', { exact: true }).fill('Sandbox adjustment');
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  const records = await (await request.get(`${zinc}/__money/requests`)).json();
  expect(
    records.filter((r: { path: string }) => r.path.includes('/Admin/')).map((r: { body: unknown }) => r.body),
  ).toEqual(Array(3).fill({ amount: 2.5, desc: 'Sandbox adjustment' }));
  await page.route('**/api/zinc/api/v1.0/Withdrawal/wd-pending/approve', route =>
    route.fulfill({
      status: 409,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        type: 'https://mock.zinc/docs/mock/nitrite/zinc/api/v1/insufficient_refundable_pool',
        title: 'Pool shrank',
        status: 409,
        data: { required: 10, available: 2 },
      }),
    }),
  );
  await page.goto('/withdrawals/wd-pending');
  await page.getByRole('button', { name: 'Auto approve (Airwallex)', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog.getByText(/10.00 needed, only.*2.00 refundable/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.route('**/api/zinc/api/v1.0/Fee/Withdrawal', route =>
    route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'unavailable', title: 'Unavailable', status: 503 }),
    }),
  );
  await page.getByRole('button', { name: 'Complete manually (receipt upload)', exact: true }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Cannot determine the net transfer amount/)).toBeVisible();
  await dialog.getByLabel(/receipt/).setInputFiles({
    name: 'receipt.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6jAAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await expect(dialog.getByRole('button', { name: 'Confirm', exact: true })).toBeDisabled();
});

test('320px short viewport keeps receipt and staff actions reachable above phone navigation', async ({
  page,
}, info) => {
  test.skip(!admin, 'Staff controls require admin');
  await page.setViewportSize({ width: 320, height: 568 });
  for (const [route, name] of [
    ['/wallets/w-0001', 'Deduct Usable Balance'],
    ['/withdrawals/wd-rmi-paynow', 'Requeue'],
  ] as const) {
    await page.goto(route);
    const button = page.getByRole('button', { name, exact: true });
    await button.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await button.click({ trial: true });
    await screen(page, `small-${name.replaceAll(' ', '-').toLowerCase()}`, info.project.name);
  }
  await page.goto('/withdrawals/wd-rmi-card');
  await page.getByRole('button', { name: 'Complete manually (paid by hand)' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/receipt/).setInputFiles({
    name: 'receipt.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6jAAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  const button = dialog.getByRole('button', { name: 'Confirm', exact: true });
  await button.scrollIntoViewIfNeeded();
  await button.click({ trial: true });
  await expect(dialog.getByRole('heading', { name: 'Complete parked card refund by hand' })).toBeInViewport();
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
  await expect(dialog.getByText('$9.10', { exact: true })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await screen(page, 'small-manual-dialog', info.project.name);
  await page.keyboard.press('Escape');
  await page.goto('/withdrawals');
  await page.getByRole('button', { name: 'Make a Withdrawal', exact: true }).click();
  const create = page.getByRole('dialog');
  await create.getByLabel('Amount', { exact: true }).fill('10');
  await create.getByRole('button', { name: 'Review withdrawal' }).scrollIntoViewIfNeeded();
  await expect(create.getByRole('heading', { name: 'Make a withdrawal', exact: true })).toBeInViewport();
  await expect(create.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
  await expect(create.getByRole('button', { name: 'Review withdrawal' })).toBeInViewport();
  await screen(page, 'small-create-dialog', info.project.name);
});

test('transactions: credits are green with a plus, debits have a true minus, buckets use plain words', async ({
  page,
}) => {
  // arrange + act
  await page.goto('/transactions');
  // desktop is a table, a phone is a list: find the rows by their text either way
  const deposit = page.locator('tr, li').filter({ hasText: 'Wallet top-up' }).first();
  const booking = page.locator('tr, li').filter({ hasText: 'Train booking' }).first();
  // assert
  const plus = deposit.locator('[data-direction=credit]');
  await expect(plus).toContainText('+$50.00');
  await expect(plus).toHaveClass(/text-success/);
  const minus = booking.locator('[data-direction=debit]');
  await expect(minus).toContainText('−$12.00');
  await expect(deposit).toContainText('Card');
  await expect(deposit).toContainText('Wallet');
  await expect(booking).toContainText('Held for booking');
  await expect(page.locator('body')).not.toContainText('BookingReserve');
});
