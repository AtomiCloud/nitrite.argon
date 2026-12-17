import { expect, type Page, type TestInfo } from '@playwright/test';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * AUTO_ONBOARDING (default OFF): a signed-in visitor with no zinc profile gets one created from their Logto name or email
 * instead of the /register username step. The flag is the AUTO_ONBOARDING env on the server; under mock auth the
 * `ss-mock-auto-onboard=1` cookie switches it on for one browser, so both modes run against one app. The mock session
 * is "Mock Traveller" <traveller@example.com>, so the derived name is `mock-traveller`.
 * "mock-auto-*" users exist in the mock zinc only once a profile was created for them (tests/mock-zinc/account.mjs).
 */
const state = async (page: Page) =>
  (await (await page.request.get(`${ZINC_URL}/__mock/account`)).json()) as {
    created: string[];
    auto: Record<string, string>;
  };

async function visitor(page: Page, info: TestInfo, baseURL: string | undefined, who: string, flag: boolean) {
  const id = `mock-auto-${who}-${info.project.name}`;
  const cookies = [{ name: 'ss-mock-user', value: id, url: baseURL! }];
  if (flag) cookies.push({ name: 'ss-mock-auto-onboard', value: '1', url: baseURL! });
  await page.context().addCookies(cookies);
  return id;
}

test.beforeEach(async ({ request }) => {
  await request.post(`${ZINC_URL}/__mock/account/reset`);
});
test.afterAll(async ({ request }) => {
  await request.post(`${ZINC_URL}/__mock/account/reset`);
});

test('flag off (the default): a visitor with no profile is still sent to the username step', async ({
  page,
  baseURL,
}, info) => {
  const id = await visitor(page, info, baseURL, 'a', false);
  await page.goto('/');
  await expect(page).toHaveURL(/\/register$/);
  expect((await state(page)).auto[id]).toBeUndefined();
});

test('flag on: the first sign-in creates the profile and lands on the home page', async ({ page, baseURL }, info) => {
  const id = await visitor(page, info, baseURL, 'a', true);
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page).not.toHaveURL(/register/);
  expect((await state(page)).auto[id]).toBe('mock-traveller');
  // the profile exists now: a second visit creates nothing more
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/profile$/);
  expect(Object.values((await state(page)).auto)).toEqual(['mock-traveller']);
});

test('flag on: a taken name gets a numbered suffix', async ({ page, baseURL, browser }, info) => {
  // someone else already has mock-traveller
  const first = await browser.newContext({ baseURL });
  const other = await first.newPage();
  await visitor(other, info, baseURL, 'a', true);
  await other.goto('/');
  await first.close();

  const id = await visitor(page, info, baseURL, 'b', true);
  await page.goto('/');
  await expect(page).not.toHaveURL(/register/);
  expect((await state(page)).auto[id]).toBe('mock-traveller-2');
});

test('flag on, zinc refuses: the visitor falls back to the username step, nothing is lost', async ({
  page,
  baseURL,
  request,
}, info) => {
  await request.post(`${ZINC_URL}/__mock/account/fail-create`, { data: { status: 503 } });
  await visitor(page, info, baseURL, 'a', true);
  await page.goto('/');
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByLabel('Username')).toBeVisible();
});

test('a registered visitor is untouched by the flag', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'ss-mock-auto-onboard', value: '1', url: baseURL! }]);
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/profile$/);
  expect(Object.keys((await state(page)).auto)).toEqual([]);
});
