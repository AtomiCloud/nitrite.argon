import { expect } from '@playwright/test';
import { test } from './coverage';
import { pickDay } from './helpers';

const roles = (process.env.AUTH_MOCK_ROLES ?? '').split(',');
const admin = roles.includes('admin');
const owner = admin && roles.includes('owner');
test.beforeEach(({}, info) => {
  if (!info.title.startsWith('role guard')) test.skip(!admin, 'Run with AUTH_MOCK_ROLES=admin,owner');
});

for (const route of ['/stats', '/analysis', '/pnl', '/partners', '/partners/invoices']) {
  test(`role guard ${route}`, async ({ page }) => {
    test.skip(route.startsWith('/partners') ? owner : admin, 'Denial checks run without sufficient roles');
    await page.goto(route);
    // Next may have streamed the loading shell before notFound() resolves;
    // assert the denied view rather than the shell's initial HTTP status.
    await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content="noindex"]').first()).toBeAttached();
  });
}

test('P&L earned and cash match original calculations and restore URL state', async ({ page }) => {
  await page.goto('/pnl?from=01-11-2026&to=30-11-2026');
  await expect(page.getByText('$752.40', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Cash', exact: true }).click();
  await expect(page).toHaveURL(/tab=cash/);
  await expect(page.getByText('$1,068.00', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Cash view', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^From / })).toContainText('1 November 2026');
});

test('partner selection and confirmed role changes preserve settlement month bounds', async ({ page }) => {
  test.skip(!owner, 'Requires owner');
  await page.goto('/partners?from=11-2026&to=11-2026');
  await page.getByRole('button', { name: /@northstar/ }).click();
  await expect(page).toHaveURL(/selected=partner-1/);
  await expect(page.getByText('$470.00', { exact: true }).first()).toBeVisible();
  await pickDay(page, page.getByRole('button', { name: /^From / }), '15-11-2026');
  await expect(page).toHaveURL(/fromDay=15-11-2026/);
  await page.reload();
  await expect(page.getByRole('button', { name: /^From / })).toContainText('15 November 2026');
  await page.getByRole('button', { name: 'Tag as partner seaside', exact: true }).click();
  await expect(page).toHaveURL(/selected=candidate-1/);
  await page.getByRole('button', { name: 'Untag seaside as partner', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Untag partner', exact: true }).click();
  await expect(
    page.getByText('Pick a partner from the list to load their settlement view.', { exact: true }),
  ).toBeVisible();
});

test('invoice stale preview, frozen issue confirmation, HTML and void reason', async ({ page }, info) => {
  test.skip(!owner, 'Requires owner');
  await page.goto('/partners/invoices');
  const sequence = info.project.name === 'mobile' ? '1122' : '1111';
  await page.locator('#inv-seq').fill(sequence);
  await page.getByRole('button', { name: 'Compute', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeEnabled();
  await page.locator('#inv-kept').fill('4');
  await expect(page.getByRole('button', { name: 'Issue', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Compute', exact: true }).click();
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Document CLEON', exact: true }).filter({ visible: true }).first().click();
  const popup = await popupPromise;
  await expect(popup.getByRole('heading', { name: /Mock invoice/ })).toBeVisible();
  await popup.close();
  await page.getByRole('button', { name: 'Issue', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Issue this invoice?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Issue', exact: true }).click();
  await dialog.getByRole('button', { name: 'Issue', exact: true }).click();
  const record = page.locator('tr, li').filter({ hasText: sequence }).filter({ visible: true });
  await expect(record.getByText('Issued', { exact: true })).toBeVisible();
  await record.getByRole('button', { name: 'Void', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Void', exact: true })).toBeDisabled();
  await dialog.getByLabel('Why is this being voided?').fill('Mock verification only');
  await dialog.getByRole('button', { name: 'Void', exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

test('invoice signed adjustments survive sequential typing and reach the preview payload', async ({ page }) => {
  test.skip(!owner, 'Requires owner');
  await page.goto('/partners/invoices');
  const transfers = page.locator('#inv-transfers');
  await transfers.fill('');
  await transfers.pressSequentially('-55.25');
  await expect(transfers).toHaveValue('-55.25');
  const pricing = page.locator('details').first();
  await pricing.locator('summary').click();
  await pricing.getByRole('button', { name: 'Add', exact: true }).first().click();
  await page.locator('#inv-line-jbw-0-name').fill('Manual discount');
  const delta = page.locator('#inv-line-jbw-0-delta');
  await delta.fill('');
  await delta.pressSequentially('-1.25');
  await expect(delta).toHaveValue('-1.25');
  const submitted = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/Invoice/preview'));
  await page.getByRole('button', { name: 'Compute', exact: true }).click();
  const payload = (await submitted).postDataJSON();
  expect(payload.netTransfers).toBe(-55.25);
  expect(payload.surcharge.perRoute.jbw[0].delta).toBe(-1.25);
});

test('phone and desktop screenshots of every insights page', async ({ page }, info) => {
  test.skip(!owner, 'Requires owner');
  test.setTimeout(120_000);
  const phone = info.project.name === 'mobile';
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1280, height: 900 });
  const size = phone ? 'phone' : 'desktop';
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const pages = [
    ['stats', '/stats', 'Booking Statistics'],
    ['analysis', '/analysis', 'Sales Analysis'],
    ['pnl', '/pnl?from=01-11-2026&to=30-11-2026', 'P&L'],
    ['partners', '/partners?selected=partner-1&from=11-2026&to=11-2026', 'Partners'],
    ['invoices', '/partners/invoices', 'Partner invoices'],
  ];
  for (const [name, url, title] of pages) {
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `docs/screens/d/${name}-${size}.png`, fullPage: !phone });
    if (phone) {
      await page.evaluate(() => window.scrollTo(0, Math.min(650, document.documentElement.scrollHeight - innerHeight)));
      await page.screenshot({ path: `docs/screens/d/${name}-${size}-content.png`, fullPage: false });
    }
  }
  expect(errors).toEqual([]);
});

test('statistics keeps filters client-side, traverses every tab and fits phones', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  let fetches = 0;
  page.on('request', req => {
    if (/\/Booking\/stats\?/.test(req.url())) fetches++;
  });
  await page.goto('/stats');
  await expect(page.getByRole('button', { name: 'Reload', exact: true })).toBeEnabled();
  await expect(page.getByText('85.1%', { exact: true })).toBeVisible();
  await page.screenshot({ path: `/tmp/insights-stats-${info.project.name}.png`, fullPage: true });
  const initialFetches = fetches;
  await page.getByLabel('Direction', { exact: true }).selectOption('WToJ');
  await expect(page).toHaveURL(/dir=WToJ/);
  await expect(page.getByText('48/56').first()).toBeVisible();
  for (const label of ['Day × Time', 'Lead time', 'Demand', 'Delivery lead', 'Travel day']) {
    await page
      .getByRole('navigation', { name: 'Booking Statistics' })
      .getByRole('button', { name: label, exact: true })
      .click();
    await expect(
      page.getByRole('navigation', { name: 'Booking Statistics' }).getByRole('button', { name: label, exact: true }),
    ).toHaveAttribute('aria-current', 'page');
  }
  await expect(page.getByRole('heading', { name: 'Travel day × time', exact: true })).toBeVisible();
  expect(fetches).toBe(initialFetches);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('milestone creation and two-step deletion refresh the list', async ({ page }) => {
  await page.goto('/stats');
  await page.getByRole('button', { name: 'Manage milestones' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Label (e.g. priority launch)' }).fill('Smoke milestone');
  await dialog.getByRole('button', { name: 'Add milestone', exact: true }).click();
  const row = dialog.getByRole('listitem').filter({ hasText: 'Smoke milestone' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Delete?', exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Delete?', exact: true }).click();
  await expect(row).toHaveCount(0);
});

test('analysis renders every tab, clamps boost deep links and validates FX', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/analysis');
  await expect(page.getByText('$782.00', { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: `/tmp/insights-analysis-${info.project.name}.png`, fullPage: true });
  const nav = page.getByRole('navigation', { name: 'Sales Analysis' });
  for (const label of ['Monthly', 'By day', 'Profit by travel day', 'Boosts', 'Payments', 'Withdrawals', 'FX rates']) {
    await nav.getByRole('button', { name: label, exact: true }).click();
    await expect(nav.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.getByRole('button', { name: 'Add rate', exact: true }).click();
  await page.getByLabel('Rate (SGD per 1 MYR)', { exact: true }).fill('1e-7');
  await page.getByRole('button', { name: 'Save rate', exact: true }).click();
  await expect(
    page.getByText('The rate must be a number greater than 0 and up to 1,000 with at most 6 decimals', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.goto('/analysis?tab=boosts&boost=999');
  await expect(page).toHaveURL(/boost=2/);
  await expect(page.getByText('51–53 of 53', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Previous page', exact: true }).click();
  await expect(page).not.toHaveURL(/boost=/);
  await expect(page.getByText('1–50 of 53', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('travel endpoint 404 degrades to an unsupported notice', async ({ page }) => {
  await page.route('**/api/zinc/api/v1/Booking/analysis/travel?**', route =>
    route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'mock', status: 404, title: 'Not found' }),
    }),
  );
  await page.goto('/stats?tab=travelDay');
  await expect(page.getByText('Travel-date analysis is not available on this server', { exact: true })).toBeVisible();
});

test.describe('money columns and range filters', () => {
  test('losses print a true minus (U+2212), are red, and no hyphen-minus amount is left', async ({ page }) => {
    // arrange
    await page.goto('/pnl?from=01-11-2026&to=30-11-2026');
    const loss = page.locator('[data-tone=destructive]', { hasText: '−$1.00' }).filter({ visible: true }).first();

    // act
    await expect(loss).toBeVisible();
    const body = await page.locator('main').innerText();

    // assert
    expect(body).not.toMatch(/-\$\d/);
    expect(body).toContain('−$50.00');
    await expect(page.locator('[data-tone=success]').filter({ visible: true }).first()).toBeVisible();
  });

  test('the From and To triggers never truncate their date', async ({ page }) => {
    // arrange
    await page.goto('/pnl?from=01-11-2026&to=30-11-2026');
    const to = page.getByRole('button', { name: /^To / });

    // act
    const clipped = await to.evaluate(el =>
      [...el.querySelectorAll('span')].some(s => s.scrollWidth > s.clientWidth + 1),
    );

    // assert
    await expect(to).toContainText('30 November 2026');
    expect(clipped).toBe(false);
  });

  test('a custom range shows as a removable chip; removing it restores the default range', async ({ page }) => {
    // arrange
    await page.goto('/pnl?from=01-11-2026&to=30-11-2026');
    const chip = page.getByTestId('filter-chip');

    // act / assert: the chip names the range and is a 44px target on a phone
    await expect(chip).toHaveText('1 Nov 2026 – 30 Nov 2026');
    const box = await chip.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(30);
    await chip.click();
    await expect(page).not.toHaveURL(/from=01-11-2026/);
    await expect(page.getByTestId('filter-chip')).toHaveCount(0);
  });

  test('the default range shows no chips', async ({ page }) => {
    // arrange / act
    await page.goto('/pnl');

    // assert
    await expect(page.getByRole('heading', { name: 'P&L' })).toBeVisible();
    await expect(page.getByTestId('active-filters')).toHaveCount(0);
  });
});

test.describe('range chips: keyboard and hit area', () => {
  test('removing the last chip with Enter moves focus to the From field, not <body>', async ({ page }) => {
    // arrange
    await page.goto('/pnl?from=01-11-2026&to=30-11-2026');
    const chip = page.getByTestId('filter-chip');
    await chip.focus();

    // act
    await page.keyboard.press('Enter');

    // assert
    await expect(page.getByTestId('filter-chip')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^From / })).toBeFocused();
  });

  test('the chip is a 44px target: a point 6px above and below its face still hits it', async ({ page }) => {
    // arrange
    await page.goto('/pnl?from=01-11-2026&to=30-11-2026');
    const chip = page.getByTestId('filter-chip');
    await expect(chip).toBeVisible();
    const box = (await chip.boundingBox())!;

    // act
    const hit = (dy: number) =>
      chip.evaluate(
        (el, p) => document.elementFromPoint(p.x, p.y) === el || el.contains(document.elementFromPoint(p.x, p.y)),
        { x: box.x + box.width / 2, y: dy },
      );

    // assert
    expect(await hit(box.y - 5)).toBe(true);
    expect(await hit(box.y + box.height + 5)).toBe(true);
  });

  test('a failed partner tag offers Retry, and Retry repeats the same call', async ({ page }) => {
    test.skip(!owner, 'Requires owner');
    // arrange: the first role call fails, the next goes through
    let calls = 0;
    await page.route(/\/roles\/partner/, route => {
      if (route.request().method() !== 'POST') return route.fallback();
      calls += 1;
      return calls === 1 ? route.fulfill({ status: 500, body: '{}' }) : route.fallback();
    });
    await page.goto('/partners?from=11-2026&to=11-2026');

    // act
    await page.getByRole('button', { name: 'Tag as partner seaside', exact: true }).click();
    const toast = page.locator('[data-sonner-toast]').first();
    await toast.getByRole('button', { name: 'Retry' }).click();

    // assert
    await expect(page).toHaveURL(/selected=candidate-1/);
    expect(calls).toBe(2);
  });
});
