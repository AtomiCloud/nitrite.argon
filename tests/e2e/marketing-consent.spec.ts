import { expect, type Page } from '@playwright/test';
import { test } from './coverage';
import { appAlert, fillUsername } from './helpers';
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
  auto: Record<string, string>;
  consents: Record<string, { marketingConsent: boolean; marketingConsentAt: string | null }>;
  marketingConsentCalls: number;
  emailNotifications: boolean;
};
const mockState = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/account`)).json()) as Mock;
const ME = 'mock-user-0001';
/** What the mock zinc holds for one user (the pair is per user id; untouched = never decided). */
const consentOf = async (page: Page, id = ME) =>
  (await mockState(page)).consents[id] ?? { marketingConsent: false, marketingConsentAt: null };
const hook = (page: Page, name: string, data: object) =>
  page.request.post(`${ZINC_URL}/__mock/account/${name}`, { data });

test.beforeEach(async ({ page }) => {
  await page.request.post(`${ZINC_URL}/__mock/account/reset`);
});

async function startRegister(page: Page, baseURL: string | undefined, name: string) {
  await page.context().addCookies([{ name: 'ss-mock-user', value: NEW_USER, url: baseURL! }]);
  await page.goto('/register');
  await fillUsername(page, name, 'Username has not been taken');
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
    expect((await consentOf(page)).marketingConsent).toBe(true);
    expect((await consentOf(page)).marketingConsentAt).not.toBeNull();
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
    expect((await consentOf(page)).marketingConsent).toBe(false);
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
    expect((await consentOf(page)).marketingConsent).toBe(false);
  });

  test('the booking-email switch and the marketing switch are independent', async ({ page }) => {
    await page.goto('/profile');
    await page.getByRole('switch', { name: 'Booking emails' }).click();
    await expect(page.getByRole('switch', { name: 'Booking emails' })).not.toBeChecked();
    await expect(sw(page)).not.toBeChecked();
    expect((await consentOf(page)).marketingConsent).toBe(false);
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

test.describe('register: the choice on screen is the choice being saved', () => {
  const box = (page: Page) => page.getByRole('checkbox', { name: /marketing about other products/i });

  test('the box and its labels are locked while signup is pending, and the saved value is what was shown', async ({
    page,
    baseURL,
  }, info) => {
    // arrange: a slow signup, marketing ticked
    const name = `seal-lock-${info.project.name}`;
    await startRegister(page, baseURL, name);
    await page.getByRole('checkbox', { name: /terms and conditions/i }).click();
    await page.getByRole('checkbox', { name: /privacy policy/i }).click();
    await box(page).click();
    await hook(page, 'delay', { create: 1500 });

    // act: submit, then try to untick by the box, by the sentence and by keyboard while it is pending
    await page.getByRole('button', { name: /create account|processing/i }).click();
    await expect(box(page)).toBeDisabled();
    await box(page)
      .click({ force: true })
      .catch(() => undefined);
    await page.getByText('Send me marketing about other products').click({ force: true });
    await page.keyboard.press('Space');

    // assert: still ticked on screen while pending, and that is what zinc stored
    await expect(box(page)).toBeChecked();
    await expect.poll(async () => (await mockState(page)).created, { timeout: 8000 }).toContain(name);
    expect((await mockState(page)).createdConsent[name]).toBe(true);
  });

  test('a failed signup unlocks the box and keeps the choice', async ({ page, baseURL }, info) => {
    await startRegister(page, baseURL, `seal-fail-${info.project.name}`);
    await page.getByRole('checkbox', { name: /terms and conditions/i }).click();
    await page.getByRole('checkbox', { name: /privacy policy/i }).click();
    await box(page).click();
    await hook(page, 'fail-create', { status: 500 });
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(appAlert(page)).toBeVisible();
    await expect(box(page)).toBeEnabled();
    await expect(box(page)).toBeChecked();
    await box(page).click(); // the user can change it again
    await expect(box(page)).not.toBeChecked();
  });
});

test.describe('profile switch: target, focus and one write per save', () => {
  const sw = (page: Page) => page.getByRole('switch', { name: 'Marketing from DurianCloud and its network' });

  test('the hit area is at least 48x44 (the 48x28 track is padded), on the switch itself', async ({ page }) => {
    await page.goto('/profile');
    const b = (await sw(page).boundingBox())!;
    const hit = (x: number, y: number) =>
      page.evaluate(
        ([px, py]) => document.elementFromPoint(px, py)?.closest('[data-testid="marketing-consent-switch"]') != null,
        [x, y] as const,
      );
    // the track is 28 tall: 6px above and below it (the pad is 8) still land on the switch, 12px away does not
    expect(await hit(b.x + b.width / 2, b.y - 6)).toBe(true);
    expect(await hit(b.x + b.width / 2, b.y + b.height + 6)).toBe(true);
    expect(await hit(b.x + b.width / 2, b.y - 12)).toBe(false);
    expect(b.width).toBeGreaterThanOrEqual(48);
    expect(b.height + 16).toBeGreaterThanOrEqual(44);
  });

  test('keeps keyboard focus while saving, shows Saving…, and a second press is ignored (one write)', async ({
    page,
  }) => {
    await page.goto('/profile');
    await hook(page, 'delay', { marketing: 1200 });
    await sw(page).focus();
    await page.keyboard.press('Space');

    // pending: still focused (aria-disabled, not native disabled), busy, with a status in the reserved line
    await expect(sw(page)).toBeFocused();
    await expect(sw(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(sw(page)).toHaveAttribute('aria-busy', 'true');
    await expect(sw(page)).not.toHaveAttribute('disabled', /.*/);
    await expect(page.getByRole('status').filter({ hasText: 'Saving…' })).toBeVisible();
    const spinner = page.getByRole('status').filter({ hasText: 'Saving…' }).locator('svg');
    expect(await spinner.evaluate(el => getComputedStyle(el).animationName)).toBe('none'); // reduced motion
    await page.keyboard.press('Space');
    await sw(page).click({ force: true });

    // settled: one write, still focused, on
    await expect(page.getByText('Marketing turned on')).toBeVisible();
    await expect(sw(page)).toBeFocused();
    await expect(sw(page)).toBeChecked();
    await expect(sw(page)).toHaveAttribute('aria-busy', 'false');
    expect((await mockState(page)).marketingConsentCalls).toBe(1);
  });

  test('the status line is reserved: the page does not move while saving', async ({ page }) => {
    await page.goto('/profile');
    await hook(page, 'delay', { marketing: 1000 });
    const stored = page.getByTestId('marketing-consent-when');
    const before = (await stored.boundingBox())!.y;
    await sw(page).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saving…' })).toBeVisible();
    expect((await stored.boundingBox())!.y).toBe(before);
    await expect(page.getByText('Marketing turned on')).toBeVisible();
    expect((await stored.boundingBox())!.y).toBe(before);
  });

  test('after a failed save the switch keeps focus and the keyboard can retry', async ({ page }) => {
    await page.goto('/profile');
    await hook(page, 'fail-marketing', { status: 500 });
    await sw(page).focus();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('marketing-consent-error')).toBeVisible();
    await expect(sw(page)).toBeFocused();
    await expect(sw(page)).not.toBeChecked();
    // the failed save has fully settled: the switch accepts a press again (it is aria-disabled while a save is pending)
    await expect(sw(page)).not.toHaveAttribute('aria-disabled', 'true');
    await expect(sw(page)).toHaveAttribute('aria-busy', 'false');
    await expect.poll(async () => (await mockState(page)).marketingConsentCalls).toBe(1);

    // retry from the keyboard once zinc is back
    await hook(page, 'fail-marketing', { status: 0 });
    await page.keyboard.press('Space');
    await expect(sw(page)).toBeChecked();
    await expect(page.getByTestId('marketing-consent-error')).toHaveCount(0);
    await expect.poll(async () => (await mockState(page)).marketingConsentCalls).toBe(2);
    expect((await consentOf(page)).marketingConsent).toBe(true);
  });
});

test.describe('mock zinc keeps consent per user', () => {
  /** A signed-in visitor with no profile: the mock-auto-* ids exist in the mock only once something created them. */
  async function signupAs(page: Page, baseURL: string | undefined, id: string, username: string, tick: boolean) {
    await page.context().clearCookies();
    await page.context().addCookies([{ name: 'ss-mock-user', value: id, url: baseURL! }]);
    await page.goto('/register');
    await fillUsername(page, username, 'Username has not been taken');
    await page.getByRole('checkbox', { name: /terms and conditions/i }).click();
    await page.getByRole('checkbox', { name: /privacy policy/i }).click();
    if (tick) await page.getByRole('checkbox', { name: /marketing about other products/i }).click();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect.poll(async () => (await mockState(page)).auto[id]).toBe(username);
  }

  test('an opted-in signup is read back on the profile, and a second account is not affected', async ({
    page,
    baseURL,
  }, info) => {
    const a = `mock-auto-opt-in-${info.project.name}`;
    const b = `mock-auto-opt-out-${info.project.name}`;
    await signupAs(page, baseURL, a, `in-${info.project.name}`, true);
    await signupAs(page, baseURL, b, `out-${info.project.name}`, false);

    // zinc state: A on with a stamp, B off with none
    const s = await mockState(page);
    expect(s.consents[a].marketingConsent).toBe(true);
    expect(s.consents[a].marketingConsentAt).not.toBeNull();
    expect(s.consents[b]).toEqual({ marketingConsent: false, marketingConsentAt: null });

    // B (signed in now) sees off and never decided, even though A opted in
    await page.goto('/profile');
    await expect(page.getByRole('switch', { name: /Marketing from DurianCloud/ })).not.toBeChecked();
    await expect(page.getByTestId('marketing-consent-when')).toHaveText('You have not made a choice yet.');

    // A (signed in again) reads their signup choice back
    await page.context().clearCookies();
    await page.context().addCookies([{ name: 'ss-mock-user', value: a, url: baseURL! }]);
    await page.goto('/profile');
    await expect(page.getByRole('switch', { name: /Marketing from DurianCloud/ })).toBeChecked();
    await expect(page.getByTestId('marketing-consent-when')).toContainText('Last changed');

    // a PUT for A moves A only, and is idempotent for the stamp
    const put = (id: string, enabled: boolean) =>
      page.request.put(`${ZINC_URL}/api/v1/User/${id}/marketing-consent`, { data: { enabled } });
    const stamp = (await consentOf(page, a)).marketingConsentAt;
    expect((await put(a, true)).ok()).toBe(true);
    expect((await consentOf(page, a)).marketingConsentAt).toBe(stamp);
    expect((await put(a, false)).ok()).toBe(true);
    expect((await consentOf(page, a)).marketingConsent).toBe(false);
    expect((await consentOf(page, b)).marketingConsent).toBe(false);
  });

  test('zinc answers 404 to a consent save for a missing or wiped user', async ({ page, baseURL }, info) => {
    const put = (id: string) =>
      page.request.put(`${ZINC_URL}/api/v1/User/${id}/marketing-consent`, { data: { enabled: true } });
    expect((await put('mock-auto-nobody')).status()).toBe(404);
    expect((await put(ME)).status()).toBe(200);
    await hook(page, 'wipe', { id: ME });
    expect((await put(ME)).status()).toBe(404);
    expect((await page.request.get(`${ZINC_URL}/api/v1/User/${ME}`)).status()).toBe(404);
    void baseURL;
    void info;
  });

  test('auto-onboarding omits the field: off, no stamp, no consent PUT', async ({ page, baseURL }, info) => {
    const id = `mock-auto-onboard-${info.project.name}`;
    await page.context().addCookies([
      { name: 'ss-mock-user', value: id, url: baseURL! },
      { name: 'ss-mock-auto-onboard', value: '1', url: baseURL! },
    ]);
    await page.goto('/');
    await expect.poll(async () => (await mockState(page)).auto[id]).toBeTruthy();

    const s = await mockState(page);
    const body = s.createBodies.at(-1)!;
    expect(Object.hasOwn(body, 'marketingConsent')).toBe(false); // nothing ticked, nothing sent
    expect(s.consents[id]).toEqual({ marketingConsent: false, marketingConsentAt: null });
    expect(s.marketingConsentCalls).toBe(0);
    await page.goto('/profile');
    await expect(page.getByRole('switch', { name: /Marketing from DurianCloud/ })).not.toBeChecked();
    expect((await mockState(page)).marketingConsentCalls).toBe(0);
  });
});
