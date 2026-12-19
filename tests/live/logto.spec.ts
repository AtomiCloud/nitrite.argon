import { expect, test } from '@playwright/test';

const username = process.env.LOGTO_TEST_USERNAME;
const password = process.env.LOGTO_TEST_PASSWORD;

test.skip(!username || !password, 'set LOGTO_TEST_USERNAME / LOGTO_TEST_PASSWORD (local seed) to run');

test('signs in through Logto and reaches a signed-in page', async ({ page }) => {
  await page.goto('/sign-in?returnTo=/schedules');
  // Logto hosted sign-in (local instance)
  await expect(page).toHaveURL(/localhost:3001/);
  await page.locator('input[name="identifier"], input[name="username"]').first().fill(username!);
  const pw = page.locator('input[name="password"]');
  if (!(await pw.isVisible().catch(() => false)))
    await page
      .getByRole('button', { name: /sign in|continue/i })
      .first()
      .click();
  await pw.fill(password!);
  await page
    .getByRole('button', { name: /sign in|continue/i })
    .first()
    .click();
  // consent screen on first login, if Logto shows one
  const consent = page.getByRole('button', { name: /authorize|continue|allow/i });
  if (await consent.isVisible({ timeout: 3_000 }).catch(() => false)) await consent.click();

  // back on the app: either registered (schedules) or first login (register)
  test.info().annotations.push({ type: 'landed', description: 'pending' });
  await page.waitForURL(/localhost:3000\/(schedules|register)/, { timeout: 30_000 });
  test.info().annotations[0].description = new URL(page.url()).pathname;
  console.log(`landed on ${new URL(page.url()).pathname}`);
  if (page.url().includes('/schedules')) {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(
      page
        .locator('[data-testid=slot]')
        .first()
        .or(page.getByText(/no schedules/i)),
    ).toBeVisible();
  }
  // the session cookie survives a reload: no bounce back through Logto (tests/live/session.spec.ts covers refresh)
  await page.reload();
  expect(new URL(page.url()).origin).toBe(new URL(test.info().project.use.baseURL ?? 'http://localhost:3000').origin);
});
