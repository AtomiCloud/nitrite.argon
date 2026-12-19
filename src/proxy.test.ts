import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  COOKIE_NAME,
  ENDPOINT,
  RESOURCE,
  APP_ID,
  SECRET,
  fakeLogto,
  json,
  oidcError,
  rotated,
  sessionCookieHeader,
  unseal,
} from '@/lib/auth/test-support/logto-fake';
import { resetRefreshFlights } from '@/lib/auth/refresh';
import { SESSION_ENDED_HEADER } from '@/lib/auth/session-ended';

vi.mock('server-only', () => ({}));

const ENV = {
  APP_BASE_URL: 'https://site.example',
  ZINC_API_URL: 'http://zinc',
  LOGTO_ENDPOINT: ENDPOINT,
  LOGTO_APP_ID: APP_ID,
  LOGTO_APP_SECRET: 'secret',
  LOGTO_API_RESOURCE: RESOURCE,
  LOGTO_COOKIE_SECRET: SECRET,
  ERROR_PORTAL_URL: 'https://errors.example',
  LANDSCAPE: 'lapras',
};
const saved = { ...process.env };

async function request(path: string, cookie?: string) {
  return new NextRequest(`https://site.example${path}`, { headers: cookie ? { cookie } : {} });
}

/** The cookie header the page / route handler behind the proxy will receive. */
const forwardedCookie = (res: Response) => res.headers.get('x-middleware-request-cookie');

beforeEach(async () => {
  Object.assign(process.env, ENV);
  delete process.env.AUTH_MOCK;
  resetRefreshFlights();
});
afterEach(() => {
  for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
  Object.assign(process.env, saved);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('proxy', () => {
  it('lets anonymous visitors straight through without calling Logto', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const { proxy } = await import('./proxy');
    // Act
    const res = await proxy(await request('/'));
    // Assert
    expect(res.headers.get('x-middleware-next')).toBe('1');
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(logto.fetchMock).not.toHaveBeenCalled();
  });

  it('passes a still-valid session through untouched', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const { proxy } = await import('./proxy');
    // Act
    const res = await proxy(await request('/profile', await sessionCookieHeader({ expiresInSec: 1800 })));
    // Assert
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(forwardedCookie(res)).toBeNull();
    expect(logto.tokenBodies).toHaveLength(0);
  });

  it('refreshes an expired access token before the page renders: the browser gets the new cookie and the page sees it too', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const { proxy } = await import('./proxy');
    // Act
    const res = await proxy(await request('/profile', await sessionCookieHeader({ expiresInSec: -30 })));
    // Assert: one refresh, answered by Logto with a rotated refresh token
    expect(logto.tokenBodies).toHaveLength(1);
    const toBrowser = res.headers.get('set-cookie')!;
    expect(toBrowser).toContain(`${COOKIE_NAME}=`);
    const browserSession = await unseal(toBrowser.split(';', 1)[0].slice(COOKIE_NAME.length + 1));
    expect(browserSession.refreshToken).toBe('rt-new');
    // the render behind the proxy carries the same cookie, so it does not refresh (and consume the token) again
    const toPage = forwardedCookie(res)!;
    expect(toPage).toContain(`${COOKIE_NAME}=`);
    const pageSession = await unseal(toPage.slice(toPage.indexOf('=') + 1));
    expect(pageSession.refreshToken).toBe('rt-new');
  });

  it('shares one refresh between requests that carry the same cookie (a page load fires several at once)', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const { proxy } = await import('./proxy');
    const cookie = await sessionCookieHeader({ expiresInSec: -30 });
    // Act
    const all = await Promise.all([
      proxy(await request('/profile', cookie)),
      proxy(await request('/api/zinc/api/v1/User/u1', cookie)),
      proxy(await request('/profile?_rsc=1', cookie)),
    ]);
    // Assert: Logto saw the old refresh token exactly once, every response carries the one new cookie
    expect(logto.tokenBodies).toHaveLength(1);
    const cookies = all.map(r => r.headers.get('set-cookie')!.split(';', 1)[0]);
    expect(new Set(cookies).size).toBe(1);
  });

  it('ends a session Logto refuses: the cookie is dropped for the browser and the page, so the visitor is simply signed out', async () => {
    // Arrange
    fakeLogto(() => oidcError('invalid_grant', 'refresh token already used', 400));
    const { proxy } = await import('./proxy');
    // Act
    const res = await proxy(await request('/profile', await sessionCookieHeader({ expiresInSec: -30 })));
    // Assert
    const toBrowser = res.headers.get('set-cookie')!;
    expect(toBrowser).toContain(`${COOKIE_NAME}=;`);
    expect(toBrowser).toMatch(/Max-Age=0/i);
    expect(res.headers.get(SESSION_ENDED_HEADER)).toBe('1');
    expect(forwardedCookie(res) ?? '').not.toContain(COOKIE_NAME);
  });

  it('keeps the cookie when Logto is only unreachable, so the next request can try again', async () => {
    // Arrange
    fakeLogto(() => json({ error: 'server_error' }, 503));
    const { proxy } = await import('./proxy');
    // Act
    const res = await proxy(await request('/profile', await sessionCookieHeader({ expiresInSec: -30 })));
    // Assert
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(forwardedCookie(res)).toBeNull();
    expect(res.headers.get(SESSION_ENDED_HEADER)).toBeNull();
  });

  it('does nothing in mock-auth mode', async () => {
    // Arrange
    process.env.AUTH_MOCK = '1';
    const logto = fakeLogto(() => rotated('rt-new'));
    const { proxy } = await import('./proxy');
    // Act
    const res = await proxy(await request('/profile', await sessionCookieHeader({ expiresInSec: -30 })));
    // Assert
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(logto.fetchMock).not.toHaveBeenCalled();
  });

  it('does nothing while sign-in is switched off (no Logto app configured)', async () => {
    // Arrange
    process.env.LOGTO_APP_ID = '';
    process.env.LOGTO_APP_SECRET = '';
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const logto = fakeLogto(() => rotated('rt-new'));
    const { proxy } = await import('./proxy');
    // Act
    const res = await proxy(await request('/profile', await sessionCookieHeader({ expiresInSec: -30 })));
    // Assert
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(logto.fetchMock).not.toHaveBeenCalled();
  });
});

describe('proxy matcher', () => {
  it('covers pages, route handlers and server actions but not the build output, images or the sign-in handshake', async () => {
    // Arrange
    const { config } = await import('./proxy');
    const re = new RegExp(`^${config.matcher[0]}$`);
    // Act
    const covered = ['/', '/profile', '/api/zinc/api/v1/User/u1', '/bookings/purchase'].map(p => re.test(p));
    const skipped = [
      '/_next/static/chunks/a.js',
      '/_next/image',
      '/brand/seal.webp',
      '/icon.png',
      '/sign-in',
      '/callback',
      '/sign-out',
      '/api/health',
    ].map(p => re.test(p));
    // Assert
    expect(covered).toEqual([true, true, true, true]);
    expect(skipped.every(m => !m)).toBe(true);
  });
});
