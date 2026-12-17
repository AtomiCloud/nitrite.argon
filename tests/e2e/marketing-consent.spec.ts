import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { ZINC_URL } from './ports';

/**
 * Marketing consent (DurianCloud and its network): opt-in, off by default, separate from the Terms, editable in
 * the profile and stored on the SnatcherSeal account. Runs against the mock zinc (tests/mock-zinc/account.mjs),
 * which follows the zinc contract: POST User {marketingConsent}, PUT User/{id}/marketing-consent {enabled}.
 */
const NEW_USER = 'mock-new-user';

type Mock = {
  created: string[];
  createdConsent: Record<string, boolean>;
  createBodies: { username?: string; marketingConsent?: boolean }[];
  marketingConsent: boolean;
  marketingConsentAt: string | null;
  marketingConsentCalls: number;
  emailNotifications: boolean;
};
const mockState = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/account`)).json()) as Mock;

test.beforeEach(async ({ page }) => {
  await page.request.post(`${ZINC_URL}/__mock/account/reset`);
});

async function startRegister(page: Page, baseURL: string | undefined, name: string) {
  await page.context().addCookies([{ name: 'ss-mock-user', value: NEW_USER, url: baseURL! }]);
  await page.goto('/register');
  await page.getByLabel('Username').fill(name);
  await expect(page.getByTestId('username-status')).toHaveText('Username has not been taken');
}

test.describe('register', () => {
  test('the marketing box is unticked, optional and separate from the Terms', async ({ page, baseURL }, info) => {
    // arrange
    await startRegister(page, baseURL, `seal-sep-${info.project.name}`);
    const marketing = page.getByRole('checkbox', { name: /marketing about other products from DurianCloud/i });
    const terms = page.getByRole('checkbox', { name: /terms and conditions/i });
    const privacy = page.getByRole('checkbox', { name: /privacy policy/i });
    const submit = page.getByRole('button', { name: 'Create account' });

    // assert: off by default, with its own label that names DurianCloud and says tickets are separate
    await expect(marketing).not.toBeChecked();
    await expect(page.getByTestId('marketing-consent')).toContainText('DurianCloud and its network');
    await expect(page.getByTestId('marketing-consent')).toContainText('ticket emails are always sent');

    // assert: its own box in the DOM — not inside the Terms group and not sharing a label with the Terms boxes
    const termsGroup = page.getByRole('group', { name: 'Required to create your account' });
    await expect(termsGroup.getByRole('checkbox')).toHaveCount(2);
    await expect(termsGroup.getByRole('checkbox', { name: /marketing/i })).toHaveCount(0);
    expect(await marketing.evaluate((el, t) => el.closest('fieldset') === t, await termsGroup.elementHandle())).toBe(
      false,
    );
    await expect(page.getByTestId('marketing-consent').getByRole('link')).toHaveCount(0);

    // act + assert: Terms + Privacy alone open the form; marketing was never needed
    await expect(submit).toBeDisabled();
    await terms.click();
    await privacy.click();
    await expect(submit).toBeEnabled();
    await expect(marketing).not.toBeChecked();
  });

  test('ticking only marketing never opens the form (it does not stand in for the Terms)', async ({
    page,
    baseURL,
  }, info) => {
    await startRegister(page, baseURL, `seal-only-${info.project.name}`);
    await page.getByRole('checkbox', { name: /marketing about other products/i }).click();
    await expect(page.getByRole('button', { name: 'Create account' })).toBeDisabled();
  });

  test('creating the account without the box sends marketingConsent false', async ({ page, baseURL }, info) => {
    const name = `seal-no-${info.project.name}`;
    await startRegister(page, baseURL, name);
    await page.getByRole('checkbox', { name: /terms and conditions/i }).click();
    await page.getByRole('checkbox', { name: /privacy policy/i }).click();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect.poll(async () => (await mockState(page)).created).toContain(name);
    const s = await mockState(page);
    expect(s.createdConsent[name]).toBe(false);
    expect(s.createBodies.at(-1)?.marketingConsent).toBe(false);
  });

  test('ticking the box sends marketingConsent true', async ({ page, baseURL }, info) => {
    const name = `seal-yes-${info.project.name}`;
    await startRegister(page, baseURL, name);
    await page.getByRole('checkbox', { name: /terms and conditions/i }).click();
    await page.getByRole('checkbox', { name: /privacy policy/i }).click();
    await page.getByRole('checkbox', { name: /marketing about other products/i }).click();
    await expect(page.getByRole('checkbox', { name: /marketing about other products/i })).toBeChecked();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect.poll(async () => (await mockState(page)).created).toContain(name);
    expect((await mockState(page)).createdConsent[name]).toBe(true);
  });

  test('the whole sentence is the tap target (44px rows, no horizontal scroll)', async ({ page, baseURL }, info) => {
    await startRegister(page, baseURL, `seal-tap-${info.project.name}`);
    await page.getByText('Send me marketing about other products').click();
    await expect(page.getByRole('checkbox', { name: /marketing about other products/i })).toBeChecked();
    // the tap targets are the two labels (the 44px square round the box, and the sentence), not the 24px drawn box
    const sentence = await page.getByText('Send me marketing about other products').boundingBox();
    const square = await page.locator('label[for]:has([role="checkbox"][aria-describedby$="-note"])').boundingBox();
    expect(sentence!.height).toBeGreaterThanOrEqual(44);
    expect(square!.width).toBeGreaterThanOrEqual(44);
    expect(square!.height).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  });
});

test.describe('profile', () => {
  const sw = (page: Page) => page.getByRole('switch', { name: 'Marketing from DurianCloud and its network' });

  test('shows the choice (off, never decided), says where it is stored, and edits persist', async ({ page }) => {
    // arrange
    await page.goto('/profile');
    const section = page.getByTestId('profile-marketing');

    // assert: default off, never decided, stored-on-account helper text
    await expect(sw(page)).not.toBeChecked();
    await expect(section.getByTestId('marketing-consent-when')).toHaveText('You have not made a choice yet.');
    await expect(section).toContainText('Saved on your SnatcherSeal account and editable here any time');
    await expect(section).toContainText('ticket emails are always sent');

    // act: turn on
    await sw(page).click();
    await expect(sw(page)).toBeChecked();
    await expect(page.getByText('Marketing turned on')).toBeVisible();
    await expect(section.getByTestId('marketing-consent-when')).toContainText('Last changed');

    // assert: stored server-side, survives a reload, booking emails untouched
    let s = await mockState(page);
    expect(s.marketingConsent).toBe(true);
    expect(s.marketingConsentAt).not.toBeNull();
    expect(s.emailNotifications).toBe(true);
    await page.reload();
    await expect(sw(page)).toBeChecked();
    await expect(page.getByTestId('profile-marketing').getByTestId('marketing-consent-when')).toContainText(
      'Last changed',
    );
    await expect(page.getByRole('switch', { name: 'Booking emails' })).toBeChecked();

    // act: turn off again
    await sw(page).click();
    await expect(sw(page)).not.toBeChecked();
    await expect(page.getByText('Marketing turned off')).toBeVisible();
    s = await mockState(page);
    expect(s.marketingConsent).toBe(false);
    expect(s.marketingConsentCalls).toBe(2);
    await page.reload();
    await expect(sw(page)).not.toBeChecked();
  });

  test('a failed save reverts the switch and says so inline (not in a toast)', async ({ page }) => {
    await page.goto('/profile');
    await page.route('**/api/zinc/api/v1/User/*/marketing-consent', r =>
      r.fulfill({ status: 500, json: { type: 'x', title: 'Boom', status: 500 } }),
    );
    await sw(page).click();
    await expect(page.getByTestId('marketing-consent-error')).toHaveText(
      'Could not save your marketing choice. Please try again.',
    );
    await expect(sw(page)).not.toBeChecked();
    expect((await mockState(page)).marketingConsent).toBe(false);
  });

  test('the booking-email switch and the marketing switch are independent', async ({ page }) => {
    await page.goto('/profile');
    await page.getByRole('switch', { name: 'Booking emails' }).click();
    await expect(page.getByRole('switch', { name: 'Booking emails' })).not.toBeChecked();
    await expect(sw(page)).not.toBeChecked();
    expect((await mockState(page)).marketingConsent).toBe(false);
    await expect.poll(async () => (await mockState(page)).emailNotifications).toBe(false);
    await page.getByRole('switch', { name: 'Booking emails' }).click(); // restore for later specs
    await expect.poll(async () => (await mockState(page)).emailNotifications).toBe(true);
  });
});

test.describe('three locales', () => {
  const expected = {
    en: { label: /marketing about other products from DurianCloud/i, title: 'Marketing from DurianCloud' },
    ms: { label: /pemasaran tentang produk lain daripada DurianCloud/i, title: 'Pemasaran daripada DurianCloud' },
    zh: { label: /DurianCloud 及其合作网络其他产品的营销信息/, title: '来自 DurianCloud 及其网络的营销信息' },
  } as const;

  for (const locale of ['en', 'ms', 'zh'] as const) {
    test(`${locale}: register box and profile switch are translated, unticked and off`, async ({ page, baseURL }) => {
      await page.context().addCookies([{ name: 'locale', value: locale, url: baseURL! }]);
      await page.goto('/profile');
      const profileSwitch = page.getByRole('switch', { name: new RegExp(expected[locale].title) });
      await expect(profileSwitch).not.toBeChecked();
      if (locale !== 'en') {
        const text = await page.getByTestId('profile-marketing').innerText();
        expect(text).not.toMatch(/marketing|booking|ticket|saved on/i); // no English left in ms/zh
      }

      await page.context().addCookies([{ name: 'ss-mock-user', value: NEW_USER, url: baseURL! }]);
      await page.goto('/register');
      const box = page.getByRole('checkbox', { name: expected[locale].label });
      await expect(box).not.toBeChecked();
      if (locale !== 'en') {
        const text = await page.getByTestId('marketing-consent').innerText();
        expect(text).not.toMatch(/marketing|booking|ticket|optional/i);
      }
    });
  }
});
