import { expect, type Page, type TestInfo } from '@playwright/test';
import { test } from './coverage';
import { pickDay, pickRadio, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Page group E: landing, register, profile, legal pages. Runs against the mock
 * zinc (tests/mock-zinc/account.mjs adds username/create/opt-out routes). Mock
 * auth is always signed in; the `ss-mock-user` cookie switches to a user zinc
 * does not know = an UNREGISTERED viewer. Screenshots go to docs/screens/e/.
 */
const ZINC = ZINC_URL;
const NEW_USER = 'mock-new-user';

async function asUnregistered(page: Page, baseURL: string | undefined) {
  await page.context().addCookies([{ name: 'ss-mock-user', value: NEW_USER, url: baseURL! }]);
}

async function shot(page: Page, info: TestInfo, name: string, fullPage = true) {
  await page.waitForTimeout(350); // let transitions settle
  await page.screenshot({
    path: `docs/screens/e/${name}-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage,
  });
}

const mockState = async (page: Page) =>
  (await (await page.request.get(`${ZINC}/__mock/account`)).json()) as {
    created: string[];
    emailNotifications: boolean;
    emailNotificationCalls: number;
  };

test.describe('landing', () => {
  test('hero search builds the /schedules URL for the route chosen', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('snatched');
    await shot(page, info, 'landing-top', false);

    const search = page.getByTestId('hero-search');
    const direction = search.getByRole('radiogroup', { name: 'Travel direction' });
    // a route is named by the words on it, so the names match exactly
    const toJb = direction.getByRole('radio', { name: 'Woodlands to JB', exact: true });
    await expect(toJb).toBeChecked();
    await pickRadio(direction.getByRole('radio', { name: 'JB to Woodlands', exact: true }));
    await expect(toJb).not.toBeChecked();

    await pickDay(page, search.getByLabel('Date'), sgtDate(5));
    await search.getByRole('button', { name: /secure my tickets/i }).click();
    await expect(page).toHaveURL(new RegExp(`/schedules\\?date=${sgtDate(5)}&direction=JToW`));
  });

  test('full page + FAQ timetable, and no unverified marketing claims', async ({ page }, info) => {
    await page.goto('/');
    await page.getByText('What are the timeslots available for booking?').click();
    const slots = page.locator('#timetable');
    await expect(slots.getByTestId('times-sgToJb').getByRole('listitem')).toHaveCount(13); // from Woodlands
    await expect(slots.getByTestId('times-jbToSg').getByRole('listitem')).toHaveCount(18); // from JB Sentral
    await expect(slots.getByText('12:30 PM')).toBeVisible();
    await shot(page, info, 'landing-full');

    // The refund question asks about timing. Keep rejecting money-back
    // promises anywhere else, including elsewhere in the FAQ.
    const question = 'When do I get my money back?';
    await expect(page.locator('#faq-refunds > summary')).toContainText(question);
    const text = (await page.locator('main').innerText()).replace(question, '').toLowerCase();
    for (const claim of ['99%', '24/7', 'money back', 'guarantee', 'thousands', 'bunny']) {
      expect(text, claim).not.toContain(claim);
    }
  });

  test('FAQ has one decorative seal beside the guide, not announced to screen readers', async ({ page }) => {
    // arrange
    await page.goto('/');
    const faq = page.locator('#faq');
    // act
    const seals = faq.locator('.mascot');
    // assert: one seal for the whole FAQ (five groups would be five seals: noise), decorative only
    await expect(seals).toHaveCount(1);
    await expect(seals.first()).toHaveAttribute('data-mood', 'worried');
    await expect(seals.first()).toHaveAttribute('aria-hidden', 'true');
    // A single drawing with three entire, aligned frames for the blink.
    const pose = seals.first().locator('img.seal-layer');
    await expect(pose).toHaveCount(1);
    await pose.scrollIntoViewIfNeeded();
    expect(
      await pose.evaluate(async (img: HTMLImageElement) => {
        // A responsive image reports rounded, density-corrected CSS pixels.
        // Decode the selected file without srcset to measure its actual frames.
        await img.decode();
        const strip = new Image();
        strip.src = img.currentSrc;
        await strip.decode();
        return strip.naturalHeight / strip.naturalWidth;
      }),
    ).toBe((3 * 798) / 720);
    await expect(pose).toHaveCSS('object-position', '50% 0%');
    for (const img of await seals.first().locator('img').all()) await expect(img).toHaveAttribute('alt', '');
    await expect(faq.getByRole('heading', { level: 3, name: 'Before you book' })).toBeVisible();
    const seal = await seals.first().boundingBox();
    expect(seal!.width).toBeGreaterThan(0);
    await expect(faq.locator('h3 img')).toHaveCount(5);
    expect(seal!.x + seal!.width).toBeLessThanOrEqual(page.viewportSize()!.width); // no sideways overflow
  });

  test('every section is reachable: how it works anchor', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /see how it works/i }).click();
    await expect(page).toHaveURL(/#how-it-works$/);
    await expect(page.getByRole('heading', { name: 'How it works' })).toBeInViewport();
  });

  test('how it works is five BunnyBooker-style rows: navy/paper bands, art swapping sides', async ({ page }, info) => {
    // arrange
    await page.goto('/');
    const mobile = info.project.name === 'mobile';
    // act
    const tones = await Promise.all(
      [1, 2, 3, 4, 5].map(n => page.getByTestId(`how-band-${n}`).getAttribute('data-tone')),
    );
    const layout = await Promise.all(
      [1, 2, 3, 4, 5].map(async n => {
        const row = page.getByTestId(`how-step-${n}`);
        const words = (await row.getByRole('heading', { level: 3 }).boundingBox())!;
        const art = (await row.getByTestId(`step-scene-${n}`).boundingBox())!;
        return { artRight: art.x > words.x, artBelow: art.y > words.y + words.height };
      }),
    );
    // assert
    expect(tones).toEqual(['block', 'paper', 'paper', 'block', 'paper']);
    for (const n of [1, 2, 3, 4, 5]) {
      await expect(page.getByTestId(`how-step-${n}`)).toContainText(`Step ${n}`);
    }
    if (mobile) expect(layout.map(l => l.artBelow)).toEqual([true, true, true, true, true]);
    else expect(layout.map(l => l.artRight)).toEqual([true, false, true, false, true]);
  });

  test('step scenes stay still with reduced motion (the default for e2e)', async ({ page }) => {
    // arrange
    await page.goto('/');
    const scene = page.getByTestId('step-scene-4');
    // act
    await scene.scrollIntoViewIfNeeded();
    // assert: on screen, but nothing animates and the scene is decorative
    await expect(scene).toHaveAttribute('data-play', 'false');
    await expect(scene).toHaveAttribute('aria-hidden', 'true');
    await expect(scene.locator('.landing-art-image')).toBeVisible();
    await expect(scene.locator('.landing-art-player canvas')).toHaveCount(0);
  });

  test('step scenes play on screen and pause off screen or in a hidden tab', async ({ page }) => {
    // arrange: a visitor without reduced motion
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const scene = page.getByTestId('step-scene-5');
    // act + assert: before it is scrolled to, it waits
    await expect(scene).toHaveAttribute('data-play', 'false');
    await expect(scene.locator('.landing-art-player canvas')).toHaveCount(0);
    // scrolled into view: plays. Polled with the page's state, so a miss says why (tab hidden, scene off screen, or no
    // frames rendered: the observer only reports on a rendered frame)
    await scene.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        scene.evaluate(async el => {
          const r = el.getBoundingClientRect();
          const frame = await Promise.race([
            new Promise(done => requestAnimationFrame(() => done(true))),
            new Promise(done => setTimeout(() => done(false), 500)),
          ]);
          return {
            play: el.getAttribute('data-play'),
            tab: document.visibilityState,
            onScreen: Math.round(
              ((Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / Math.max(r.height, 1)) * 100,
            ),
            frame,
          };
        }),
      )
      .toMatchObject({ play: 'true' });
    await expect(scene).toHaveAttribute('data-motion', 'playing');
    await expect(scene.locator('.landing-art-player canvas')).toBeVisible();
    // tab hidden: pauses
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(scene).toHaveAttribute('data-play', 'false');
    await expect(scene).toHaveAttribute('data-motion', 'paused');
    // tab back, then scrolled away: pauses again
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(scene).toHaveAttribute('data-play', 'true');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(scene).toHaveAttribute('data-play', 'false');
  });

  test('carries SEO metadata and JSON-LD', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/SnatcherSeal/);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /KTMB Shuttle Tebrau/);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_SG');
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
    expect(ld['@type']).toBe('Service');
    expect(ld.name).toBe('SnatcherSeal');
  });

  test('an unregistered signed-in visitor is sent to /register', async ({ page, baseURL }) => {
    await asUnregistered(page, baseURL);
    await page.goto('/');
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe('register', () => {
  test('registered user and gated pages bounce correctly', async ({ page, baseURL }) => {
    await page.goto('/register');
    await expect(page).toHaveURL(/\/$/); // registered → home
    await asUnregistered(page, baseURL);
    for (const path of ['/profile', '/policy']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/register$/);
    }
    // terms + privacy stay public while registering
    for (const path of ['/terms', '/privacy']) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
  });

  test('validates, checks availability, needs both consents, creates the user', async ({ page, baseURL }, info) => {
    await asUnregistered(page, baseURL);
    await page.goto('/register');
    const name = page.getByLabel('Username');
    const submit = page.getByRole('button', { name: 'Create account' });
    const status = page.getByTestId('username-status');
    await expect(submit).toBeDisabled();
    await shot(page, info, 'register-empty', false);

    await name.fill('Bad_Name');
    await expect(status).toHaveText('Username must only contain lowercase letters, numbers, and dashes');
    await name.fill('1abc');
    await expect(status).toHaveText('Username must start with a letter and cannot end with dashes');
    await shot(page, info, 'register-error', false);

    await name.fill('taken-name');
    await expect(status).toHaveText('Username has been taken');
    await expect(submit).toBeDisabled();
    await shot(page, info, 'register-taken', false);

    const mine = `seal-${info.project.name}`;
    await name.fill(mine);
    await expect(status).toHaveText('Username has not been taken');
    await expect(submit).toBeDisabled(); // consents missing
    await page.getByRole('checkbox', { name: /terms and conditions/i }).click();
    await expect(submit).toBeDisabled();
    await page.getByRole('checkbox', { name: /privacy policy/i }).click();
    await expect(submit).toBeEnabled();
    await shot(page, info, 'register-ready', false);

    await submit.click();
    await expect.poll(async () => (await mockState(page)).created).toContain(mine);
  });

  test('the availability check waits for a pause in typing', async ({ page, baseURL }) => {
    await asUnregistered(page, baseURL);
    const calls: string[] = [];
    page.on('request', r => {
      const m = r.url().match(/User\/exist\/([^/?]+)/);
      if (m) calls.push(m[1]);
    });
    await page.goto('/register');
    await page.getByLabel('Username').pressSequentially('quickly', { delay: 40 });
    await expect(page.getByTestId('username-status')).toHaveText('Username has not been taken');
    expect(calls).toEqual(['quickly']);
  });

  test('a stale session on create sends the user through sign-in again', async ({ page, baseURL }) => {
    await asUnregistered(page, baseURL);
    await page.goto('/register');
    // mock auth: /sign-in just returns to returnTo, so the 401 path is observable as a reload of /register
    await page.route('**/api/zinc/api/v1/User/exist/**', r =>
      r.fulfill({ status: 401, json: { type: 'x', title: 'Unauthorized', status: 401 } }),
    );
    const nav = page.waitForURL(/\/register$/, { waitUntil: 'load' });
    await page.getByLabel('Username').fill('fresh-name');
    await nav;
  });
});

test.describe('profile', () => {
  test('shows the account and toggles booking emails optimistically', async ({ page }, info) => {
    await page.goto('/profile');
    await expect(page.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible();
    await expect(page.getByText('@traveller')).toBeVisible();
    await expect(page.getByText('traveller@example.com')).toBeVisible();
    await expect(page.getByText('mock-user-0001')).toBeVisible();
    await shot(page, info, 'profile');

    const sw = page.getByRole('switch', { name: 'Booking emails' });
    await expect(sw).toBeChecked();
    await sw.click();
    await expect(sw).not.toBeChecked();
    await expect(page.getByText('Booking emails turned off')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('switch', { name: 'Booking emails' })).not.toBeChecked(); // saved server-side
    await shot(page, info, 'profile-off', false);
    await page.getByRole('switch', { name: 'Booking emails' }).click(); // restore for later specs
    await expect(page.getByRole('switch', { name: 'Booking emails' })).toBeChecked();
    // the switch flips at once: wait for zinc to hold it before the test ends (else the next test starts with it off)
    await expect.poll(async () => (await mockState(page)).emailNotifications).toBe(true);
  });

  test('reverts the switch and says so when saving fails', async ({ page }) => {
    await page.goto('/profile');
    await page.route('**/api/zinc/api/v1/User/*/email-notifications', r =>
      r.fulfill({ status: 500, json: { type: 'x', title: 'Boom', status: 500 } }),
    );
    const sw = page.getByRole('switch', { name: 'Booking emails' });
    await sw.click();
    await expect(page.getByText('Could not save your email setting. Please try again.')).toBeVisible();
    await expect(sw).toBeChecked();
    expect((await mockState(page)).emailNotifications).toBe(true);
  });

  test('shows roles only when the user has some', async ({ page }) => {
    await page.goto('/profile');
    const roles = process.env.AUTH_MOCK_ROLES ?? '';
    await expect(page.getByRole('list', { name: 'Roles' })).toHaveCount(roles ? 1 : 0);
  });
});

test.describe('legal', () => {
  for (const [path, heading, firstSection] of [
    ['/terms', 'Terms and Conditions', 'Access to SnatcherSeal'],
    ['/privacy', 'Privacy Policy', 'DATA PROTECTION NOTICE'],
    ['/policy', 'Delivery, Cancellation & Refund Policy', 'Ticket Refunds'],
  ] as const) {
    test(`${path} renders every section with a working contents list`, async ({ page }, info) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
      if (info.project.name === 'desktop') {
        const toc = page.getByRole('navigation', { name: 'On this page' });
        await toc.getByRole('link').nth(1).click();
        await expect(page).toHaveURL(/#.+/);
      }
      expect(await page.getByRole('heading', { level: 2 }).count()).toBeGreaterThan(2);
      await expect(page.getByRole('heading', { level: 2, name: firstSection })).toBeVisible();
      await shot(page, info, path.slice(1));
    });
  }

  test("privacy never prints BunnyBooker's data protection officer", async ({ page }) => {
    await page.goto('/privacy');
    const text = await page.locator('main').innerText();
    for (const leaked of ['Ho Ching Wee', 'bunnybooker', '88178504', 'PAYA LEBAR']) {
      expect(text.toLowerCase()).not.toContain(leaked.toLowerCase());
    }
    await expect(page.getByText('To be provided').first()).toBeVisible();
  });
});

test.describe('profile polish (Mobbin)', () => {
  test('a Preferences group regroups language and theme, nothing new', async ({ page }) => {
    await page.goto('/profile');
    const prefs = page.getByTestId('profile-preferences');
    await expect(prefs.getByRole('heading', { name: 'Preferences' })).toBeVisible();
    await expect(prefs.getByRole('radio', { name: 'English' })).toBeVisible();
    await expect(prefs.getByRole('radio', { name: 'Dark' })).toBeVisible();
  });

  test('the avatar shows first plus last initial and only the editable row keeps a helper line', async ({ page }) => {
    await page.goto('/profile');
    await expect(page.getByText('MT', { exact: true })).toBeVisible();
    await expect(page.getByText('Changing your name is not supported yet.')).toBeVisible();
    await expect(page.getByText('This value cannot be changed.')).toHaveCount(0);
    await expect(page.getByText('This is associated with your login method')).toHaveCount(0);
  });

  test('the read-only rows keep their explanation behind a focusable info button, not a hover title', async ({
    page,
  }) => {
    await page.goto('/profile');
    const hint = page.getByRole('button', { name: 'This is associated with your login method' });
    const box = await hint.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await hint.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('dialog').filter({ hasText: 'This is associated with your login method' }),
    ).toBeVisible();
  });

  test('the user ID copy target is a 44px thumb target on phones (36px on desktop)', async ({ page }, info) => {
    await page.goto('/profile');
    const copy = page.getByRole('button', { name: 'Copy user ID' });
    const box = await copy.boundingBox();
    const min = info.project.name === 'mobile' ? 44 : 36;
    expect(box?.width).toBeGreaterThanOrEqual(min);
    expect(box?.height).toBeGreaterThanOrEqual(min);
  });
});
