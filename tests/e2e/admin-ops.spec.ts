import { expect, test, type Page } from '@playwright/test';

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

test.describe('users', () => {
  test.beforeEach(async ({ request }) => {
    await request.post('http://localhost:9102/__mock/admin-ops-users/reset');
  });

  test('directory filters through the URL and links to the detail page', async ({ page }, info) => {
    await page.goto('/users');
    await expect(page.getByTestId('users-count')).toHaveText('6 users');
    await shots(page, info.project.name, 'users', async () => {
      await expect(page.getByTestId('users-count')).toBeVisible();
    });

    await page.getByLabel('Search by Username').fill('alice');
    await expect(page).toHaveURL(/username=alice/);
    await expect(page.getByTestId('users-count')).toHaveText('1 user');

    await page.getByLabel('Search by Email').fill('nobody@nowhere');
    await expect(page.getByText('No users found')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page).not.toHaveURL(/username=/);
    await expect(page.getByTestId('users-count')).toHaveText('6 users');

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
    await page.getByRole('button', { name: 'Wipe account' }).click();
    const dialog = page.getByRole('dialog');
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
    await page.getByRole('button', { name: 'Wipe account' }).click();
    await page
      .getByRole('dialog')
      .getByLabel(/Type the username/)
      .fill('alice-tan');
    await page.getByRole('dialog').getByRole('checkbox').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Wipe account' }).click();
    await expect(page.getByText('This account was wiped')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Wipe account' })).toHaveCount(0);
  });

  test('unknown user is a 404', async ({ page }) => {
    await page.goto('/users/does-not-exist');
    await expect(page.getByText('404')).toBeVisible();
  });
});
