import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { pickDay } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Group C (admin ops): /users, /users/[id], /discounts, /costs, /fees.
 * Needs the fake viewer to be an admin: AUTH_MOCK_ROLES=admin pnpm test:e2e
 * (PW_CHROMIUM_PATH=$(command -v google-chrome) on Nix hosts).
 * The desktop project also writes phone + desktop screenshots to docs/screens/c.
 */
test.skip(!(process.env.AUTH_MOCK_ROLES ?? '').split(',').includes('admin'), 'needs AUTH_MOCK_ROLES=admin');

const sizes = [
  { name: 'phone', width: 390, height: 844, full: false },
  { name: 'desktop', width: 1280, height: 860, full: true },
] as const;

async function shots(page: Page, project: string, name: string, ready: () => Promise<void>) {
  if (project !== 'desktop') return;
  for (const s of sizes) {
    await page.setViewportSize({ width: s.width, height: s.height });
    await ready();
    await page.waitForTimeout(350);
    await page.screenshot({ path: `docs/screens/c/${name}-${s.name}.png`, fullPage: s.full });
  }
}

/** Open the wipe dialog. Retried: on the dev server the click only works once React has hydrated. */
async function openWipe(page: Page) {
  const dialog = page.getByRole('dialog');
  await expect(async () => {
    if (!(await dialog.isVisible())) await page.getByRole('button', { name: 'Wipe account' }).click();
    await expect(dialog).toBeVisible({ timeout: 800 });
  }).toPass();
  return dialog;
}

test.describe('users', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/admin-ops-users/reset`);
  });

  test('directory filters through the URL and links to the detail page', async ({ page }, info) => {
    await page.goto('/users');
    await expect(page.getByTestId('users-count')).toHaveText('8 users');
    await shots(page, info.project.name, 'users', async () => {
      await expect(page.getByTestId('users-count')).toBeVisible();
    });

    await page.getByLabel('Search by Username').fill('alice');
    await expect(page).toHaveURL(/username=alice/);
    await expect(page.getByTestId('users-count')).toHaveText('1 user');

    // staff cannot search by email (masked for them): username and user id are the search keys
    await expect(page.getByLabel('Search by Email')).toHaveCount(0);
    await page.getByLabel('Search by Username').fill('nobody-here');
    await expect(page.getByText('No users found')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page).not.toHaveURL(/username=/);
    await expect(page.getByTestId('users-count')).toHaveText('8 users');

    await page.getByLabel('Search by Username').fill('alice');
    await expect(page.getByTestId('users-count')).toHaveText('1 user');
    await page
      .getByRole('link', { name: /alice-tan/ })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/users\/u-0002/);
    await expect(page.getByTestId('user-name')).toHaveText('alice-tan');
  });

  test('detail: tags can be added and removed, payments load more', async ({ page }, info) => {
    await page.goto('/users/u-0002-aaaa-bbbb-cccc');
    await expect(page.getByText('frequent-traveller')).toBeVisible();

    await page.getByRole('button', { name: 'Add tag' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Add tag').fill('Bad Tag!');
    await expect(dialog.getByText(/lowercase letters/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Add tag' })).toBeDisabled();
    await dialog.getByLabel('Add tag').fill('NEW-Tag_1');
    await expect(dialog.getByLabel('Add tag')).toHaveValue('new-tag_1');
    await dialog.getByRole('button', { name: 'Add tag' }).click();
    await expect(page.getByRole('list', { name: /roles/i }).getByText('new-tag_1')).toBeVisible();

    await page.getByRole('button', { name: 'Remove tag new-tag_1' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove tag' }).click();
    await expect(page.getByText('new-tag_1')).toHaveCount(0);

    await expect(page.getByText('Payments').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load more' })).toBeVisible();
    await page.getByRole('button', { name: 'Load more' }).click();
    await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);

    await shots(page, info.project.name, 'user-detail', async () => {
      await expect(page.getByTestId('user-name')).toBeVisible();
    });
  });

  test('detail: wipe needs the typed username + acknowledgement and explains conflicts', async ({ page }) => {
    // wallet not empty -> conflict toast, dialog stays open
    await page.goto('/users/u-0003-aaaa-bbbb-cccc');
    const dialog = await openWipe(page);
    const confirm = dialog.getByRole('button', { name: 'Wipe account' });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel(/Type the username/).fill('bob');
    await expect(dialog.getByText('Username does not match')).toBeVisible();
    await dialog.getByLabel(/Type the username/).fill('bob-lim');
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('checkbox').check();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(page.getByText('The wallet still holds money')).toBeVisible();

    // empty wallet -> wiped banner replaces roles + danger zone
    await page.goto('/users/u-0002-aaaa-bbbb-cccc');
    const wipe = await openWipe(page);
    await wipe.getByLabel(/Type the username/).fill('alice-tan');
    await wipe.getByRole('checkbox').check();
    await wipe.getByRole('button', { name: 'Wipe account' }).click();
    await expect(page.getByText('This account was wiped')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Wipe account' })).toHaveCount(0);
  });

  test('unknown user is a 404', async ({ page }) => {
    await page.goto('/users/does-not-exist');
    await expect(page.getByText('404')).toBeVisible();
  });
});

test.describe('screens: discounts, costs, fees', () => {
  test('discounts', async ({ page }, info) => {
    await page.goto('/discounts');
    await expect(page.getByTestId('discount-card').first()).toBeVisible();
    await shots(page, info.project.name, 'discounts', async () => {
      await expect(page.getByTestId('discount-list')).toBeVisible();
    });
    await page.getByTestId('discount-create').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shots(page, info.project.name, 'discounts-create', async () => {
      await expect(page.getByRole('dialog')).toBeVisible();
    });
  });

  test('costs', async ({ page }, info) => {
    await page.goto('/costs');
    await expect(page.getByTestId('base-cost-input')).toBeVisible();
    await shots(page, info.project.name, 'costs', async () => {
      await expect(page.getByTestId('base-cost-input')).toBeVisible();
    });
    await page.getByTestId('policy-add').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shots(page, info.project.name, 'costs-policy', async () => {
      await expect(page.getByRole('dialog')).toBeVisible();
    });
  });

  test('fees', async ({ page }, info) => {
    await page.goto('/fees');
    await expect(page.getByTestId('fee-section-Withdrawal')).toBeVisible();
    await shots(page, info.project.name, 'fees', async () => {
      await expect(page.getByTestId('fee-section-Withdrawal')).toBeVisible();
    });
  });
});

test.describe('discounts', () => {
  test('create, switch off, and delete (typed name) a discount', async ({ page }, info) => {
    const name = `E2E ${info.project.name} promo`;
    await page.goto('/discounts');
    await page.getByTestId('discount-create').first().click();
    const form = page.getByTestId('discount-form');
    await form.getByTestId('discount-name').fill(name);
    await form.getByTestId('discount-description').fill('Created by the e2e test');
    await form.getByTestId('discount-amount').fill('15');
    await form.getByTestId('discount-submit').click();
    const card = page.getByTestId('discount-card').filter({ hasText: name });
    await expect(card).toBeVisible();
    await expect(card).toContainText('15%');

    // filter by search
    await page.getByTestId('filter-search').fill('E2E');
    await expect(page).toHaveURL(/search=E2E/);
    await expect(page.getByTestId('discount-card')).toHaveCount(1);

    // the enable switch is immediate
    const sw = card.getByTestId('discount-switch');
    await expect(sw).toBeChecked();
    await sw.click();
    await expect(sw).not.toBeChecked();

    await card.getByTestId('discount-delete').click();
    const del = page.getByRole('dialog');
    await expect(del.getByTestId('discount-delete-submit')).toBeDisabled();
    await del.getByTestId('discount-delete-confirm').fill(name);
    await del.getByTestId('discount-delete-submit').click();
    await expect(page.getByTestId('discount-card').filter({ hasText: name })).toHaveCount(0);
  });
});

test.describe('costs', () => {
  test('base cost, policy create/toggle/delete', async ({ page }, info) => {
    const name = `E2E ${info.project.name} surge`;
    await page.goto('/costs');

    await expect(page.getByTestId('base-cost-update')).toBeDisabled();
    await page.getByTestId('base-cost-input').fill('21');
    await page.getByTestId('base-cost-update').click();
    await expect(page.getByTestId('current-cost')).toContainText('21');

    await page.getByTestId('policy-add').click();
    const dlg = page.getByTestId('policy-dialog');
    await dlg.getByTestId('policy-name').fill(name);
    await dlg.getByTestId('policy-amount').fill('1.234');
    await dlg.getByTestId('policy-save').click();
    await expect(dlg.getByText(/at most 2 decimals/)).toBeVisible();
    await dlg.getByTestId('policy-amount').fill('1.5');
    await dlg.getByTestId('policy-save').click();
    const row = page.getByTestId('policies-card').locator('tr, li').filter({ hasText: name }).filter({ visible: true });
    await expect(row.first()).toBeVisible();

    const toggle = row.first().getByTestId('policy-toggle');
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();

    await row.first().getByTestId('policy-delete').click();
    await page.getByTestId('delete-confirm').click();
    await expect(page.getByTestId('policies-card').getByText(name)).toHaveCount(0);
  });

  test('priority rules can be added and saved', async ({ page }) => {
    await page.goto('/costs');
    const before = await page.getByTestId('priority-rule').count();
    await page.getByTestId('rule-add').click();
    await expect(page.getByTestId('priority-rule')).toHaveCount(before + 1);
    await page.getByTestId('priority-rule').last().getByTestId('rule-name').fill('E2E rule');
    await page.getByTestId('priority-save').click();
    await expect(page.getByTestId('priority-rule').last().getByTestId('rule-name')).toHaveValue('E2E rule');
    await page.reload();
    await expect(page.getByTestId('priority-rule').last().getByTestId('rule-name')).toHaveValue('E2E rule');
    // clean up
    await page.getByTestId('priority-rule').last().getByTestId('rule-remove').click();
    await page.getByTestId('priority-save').click();
  });
});

test.describe('fees', () => {
  test('queue a fee change, cancel it, and save withdrawal settings', async ({ page }) => {
    await page.goto('/fees');
    const section = page.getByTestId('fee-section-Deposit');
    await section.getByTestId('fee-add-Deposit').click();
    const dlg = page.getByTestId('fee-add-dialog');
    await dlg.getByTestId('fee-add-percentage').fill('3');
    await dlg.getByTestId('fee-add-flatAmount').fill('0.5');
    const future = new Date(Date.now() + 3 * 86_400_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    await pickDay(
      page,
      dlg.getByTestId('fee-add-effectiveAt'),
      `${pad(future.getDate())}-${pad(future.getMonth() + 1)}-${future.getFullYear()}`,
    );
    await dlg.getByLabel('Time').fill('10:00');
    await dlg.getByTestId('fee-add-save').click();
    await expect(section.getByTestId('fee-queue-row')).toHaveCount(1);

    await section.getByTestId('fee-queue-row').getByRole('checkbox').check();
    await section.getByTestId('fee-cancel-selected-Deposit').click();
    await page.getByTestId('fee-cancel-confirm').click();
    await expect(section.getByTestId('fee-queue-row')).toHaveCount(0);

    const ws = page.getByTestId('withdrawal-settings');
    const sweep = ws.getByTestId('w-sweep');
    const was = await sweep.isChecked();
    await sweep.click();
    await ws.getByTestId('w-save').click();
    await page.reload();
    await expect(page.getByTestId('withdrawal-settings').getByTestId('w-sweep')).toHaveJSProperty(
      'ariaChecked',
      was ? 'false' : 'true',
    );
    // restore
    await page.getByTestId('withdrawal-settings').getByTestId('w-sweep').click();
    await page.getByTestId('withdrawal-settings').getByTestId('w-save').click();
  });

  test('announcement test-send needs a user id', async ({ page }) => {
    await page.goto('/fees');
    const card = page.getByTestId('announcement-card');
    await card.getByTestId('announce-user-id').fill('u-0002-aaaa-bbbb-cccc');
    await card.getByTestId('announce-send-test').click();
    await expect(page.getByText(/sent/i).first()).toBeVisible();
  });
});

test.describe('users footer', () => {
  test('the result count lives in the table footer, inside the frame', async ({ page }) => {
    // arrange
    await page.goto('/users');
    const count = page.getByTestId('users-count');
    const footer = page.locator('[data-slot=list-footer]');

    // act
    const table = await footer.locator('xpath=..').boundingBox();
    const bar = await footer.boundingBox();

    // assert
    await expect(count).toHaveText('8 users');
    await expect(footer).toContainText('8 users');
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(table!.y + table!.height + 1);
  });

  test('clear filters moves into the footer once a search is on', async ({ page }) => {
    // arrange
    await page.goto('/users');
    await page.getByLabel('Search by Username').fill('alice');
    const footer = page.locator('[data-slot=list-footer]');

    // act
    const clear = footer.getByRole('button', { name: 'Clear filters' });
    await expect(clear).toBeVisible();
    const box = await clear.boundingBox();
    await clear.click();

    // assert
    expect(box!.height).toBeGreaterThanOrEqual(43.5);
    await expect(page.getByTestId('users-count')).toHaveText('8 users');
    await expect(page).not.toHaveURL(/username=/);
  });
});

test.describe('costs: failed toggle', () => {
  test('offers no Retry: replaying the old full-replace PUT could restore stale fields', async ({ page }) => {
    // arrange: every policy PUT fails
    await page.route(/CostPolic/i, route =>
      route.request().method() === 'PUT' ? route.fulfill({ status: 500, body: '{}' }) : route.fallback(),
    );
    await page.goto('/costs');
    const toggle = page.locator('[data-testid=policy-toggle]:visible').first();
    await expect(toggle).toBeVisible();
    const before = await toggle.getAttribute('aria-checked');

    // act
    await toggle.click();
    const toast = page.locator('[data-sonner-toast]').first();
    await expect(toast).toBeVisible();

    // assert: an error toast, no way to replay it, the switch did not move
    await expect(toast.getByRole('button', { name: 'Retry' })).toHaveCount(0);
    await expect(toggle).toHaveAttribute('aria-checked', before ?? '');
  });
});

test.describe('users: copy the user ID', () => {
  test('the user ID has a copy button (44px on phones) that confirms', async ({ page, context, isMobile }) => {
    // arrange
    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
    await page.goto('/users/u-0002-aaaa-bbbb-cccc');
    const copy = page.getByRole('button', { name: 'Copy user ID' });
    await expect(copy).toBeVisible();

    // act
    const box = await copy.boundingBox();
    await copy.click();

    // assert
    expect(box!.height).toBeGreaterThanOrEqual(isMobile ? 43.5 : 35.5);
    await expect(copy).toHaveAttribute('data-copied', 'true');
  });
});
