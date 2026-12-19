import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Session handling against a REAL local Logto (see playwright.live.config.ts): the access token in the session cookie
 * expires, and the site must refresh it without the visitor noticing. The cookie is the Logto SDK's AES-GCM session
 * (base64(ciphertext).base64(iv), key = sha256(LOGTO_COOKIE_SECRET)); the tests age its access tokens to simulate the
 * one hour passing. Needs the same env as logto.spec.ts plus LOGTO_APP_ID and LOGTO_COOKIE_SECRET of the running site.
 */
const username = process.env.LOGTO_TEST_USERNAME;
const password = process.env.LOGTO_TEST_PASSWORD;
const appId = process.env.LOGTO_APP_ID;
const cookieSecret = process.env.LOGTO_COOKIE_SECRET;
const logtoHost = new URL(process.env.LOGTO_ENDPOINT ?? 'http://localhost:3001').host;

test.skip(
  !username || !password || !appId || !cookieSecret,
  'set LOGTO_TEST_USERNAME / LOGTO_TEST_PASSWORD (local seed) and the running site LOGTO_APP_ID / LOGTO_COOKIE_SECRET to run',
);

const COOKIE = `logto_${appId}`;

async function key(): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cookieSecret!));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

type Session = { refreshToken?: string; idToken?: string; accessToken?: string };

async function readSession(context: BrowserContext): Promise<Session | null> {
  const cookie = (await context.cookies()).find(c => c.name === COOKIE);
  if (!cookie || cookie.value === '') return null;
  const [ciphertext, iv] = decodeURIComponent(cookie.value).split('.');
  try {
    const clear = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: Buffer.from(iv, 'base64') },
      await key(),
      Buffer.from(ciphertext, 'base64'),
    );
    return JSON.parse(new TextDecoder().decode(clear)) as Session;
  } catch {
    return null;
  }
}

async function writeSession(context: BrowserContext, session: Session): Promise<void> {
  const old = (await context.cookies()).find(c => c.name === COOKIE)!;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(session));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), data);
  const value = `${Buffer.from(sealed).toString('base64')}.${Buffer.from(iv).toString('base64')}`;
  await context.addCookies([{ ...old, value }]);
}

/** Make every cached access token look expired (what an hour of idling does), keeping the refresh token. */
async function expireAccessTokens(context: BrowserContext): Promise<void> {
  const session = (await readSession(context))!;
  const tokens = JSON.parse(session.accessToken ?? '{}') as Record<string, { expiresAt: number }>;
  for (const t of Object.values(tokens)) t.expiresAt = Math.floor(Date.now() / 1000) - 30;
  await writeSession(context, { ...session, accessToken: JSON.stringify(tokens) });
}

/**
 * Seconds until the longest-lived cached access token expires (negative: all expired). The site only refreshes the one
 * for zinc's API, so the other cached entry (the bare OIDC one) stays as it was.
 */
async function accessTokenLifeLeft(context: BrowserContext): Promise<number> {
  const session = (await readSession(context))!;
  const tokens = JSON.parse(session.accessToken ?? '{}') as Record<string, { expiresAt: number }>;
  return Math.max(...Object.values(tokens).map(t => t.expiresAt)) - Math.floor(Date.now() / 1000);
}

async function signIn(page: Page): Promise<void> {
  await page.goto('/sign-in?returnTo=/profile');
  await page.waitForURL(url => url.host === logtoHost);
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
  await page.waitForURL(url => url.host !== logtoHost, { timeout: 30_000 });
  await page.waitForLoadState('networkidle');
}

const onLogto = (page: Page) => new URL(page.url()).host === logtoHost;

test('an expired access token is refreshed on the next page load, saved to the cookie, and nobody is asked to sign in', async ({
  page,
  context,
}) => {
  await signIn(page);
  const before = (await readSession(context))!;
  await expireAccessTokens(context);
  expect(await accessTokenLifeLeft(context)).toBeLessThan(0);

  await page.reload({ waitUntil: 'networkidle' });

  expect(onLogto(page)).toBe(false);
  expect(await accessTokenLifeLeft(context)).toBeGreaterThan(60);
  expect((await readSession(context))!.refreshToken).toBeTruthy();
  expect(before.refreshToken).toBeTruthy();
});

test('a call through the zinc proxy with an expired access token still works and renews the cookie', async ({
  page,
  context,
}) => {
  await signIn(page);
  await expireAccessTokens(context);

  const status = await page.evaluate(async () => (await fetch('/api/zinc/api/v1/Payment/features')).status);

  expect(status).toBe(200);
  expect(await accessTokenLifeLeft(context)).toBeGreaterThan(60);
});

test('two tabs that load at the same moment with an expired token both stay signed in', async ({ page, context }) => {
  await signIn(page);
  const other = await context.newPage();
  await other.goto('/profile', { waitUntil: 'networkidle' });
  await expireAccessTokens(context);

  await Promise.all([page.reload({ waitUntil: 'networkidle' }), other.reload({ waitUntil: 'networkidle' })]);

  expect(onLogto(page)).toBe(false);
  expect(onLogto(other)).toBe(false);
  expect(await accessTokenLifeLeft(context)).toBeGreaterThan(60);
});

test('a refresh token that Logto no longer accepts ends the session cleanly: one trip through sign-in, no error page', async ({
  page,
  context,
}) => {
  await signIn(page);
  const session = (await readSession(context))!;
  // an unknown refresh token, as after a revoked grant
  await writeSession(context, { ...session, refreshToken: 'revoked-refresh-token' });
  await expireAccessTokens(context);

  const statuses: number[] = [];
  page.on('response', r => statuses.push(r.status()));
  await page.goto('/profile', { waitUntil: 'networkidle' });

  // Logto's own sign-in session is still alive, so this ends back on the site, signed in again, with no 5xx on the way
  expect(statuses.filter(s => s >= 500)).toEqual([]);
  expect(new URL(page.url()).pathname).not.toMatch(/sign-in|error/);
  const after = await readSession(context);
  expect(after?.refreshToken).toBeTruthy();
  expect(after?.refreshToken).not.toBe('revoked-refresh-token');
  expect(await accessTokenLifeLeft(context)).toBeGreaterThan(60);
});

test('signing out clears the session cookie, and another tab is then asked to sign in', async ({ page, context }) => {
  await signIn(page);
  const other = await context.newPage();
  await other.goto('/profile', { waitUntil: 'networkidle' });

  // what the Log out button does: a plain form POST, then Logto's end-session hop back to the site
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/sign-out';
    document.body.append(form);
    form.submit();
  });
  await page.waitForURL(url => url.pathname === '/' && url.host !== logtoHost, { timeout: 30_000 });

  const session = await readSession(context);
  expect(session?.refreshToken ?? null).toBeNull();
  await other.goto('/profile', { waitUntil: 'networkidle' });
  expect(onLogto(other)).toBe(true);
});
