import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COOKIE_NAME as NAME,
  RESOURCE,
  fakeLogto,
  jwtExpiringIn,
  json,
  logtoConfig as config,
  nowSec,
  oidcError,
  rotated,
  seal,
  sessionCookieHeader,
  unseal,
} from '../../../tests/support/logto-fake';
import {
  refreshOnce,
  refreshSession,
  resetRefreshFlights,
  sessionCookieName,
  setCookieValue,
  type RefreshOutcome,
} from './refresh';

const sessionHeaders = async (opts: Parameters<typeof sessionCookieHeader>[0]) =>
  new Headers({ cookie: await sessionCookieHeader(opts) });

beforeEach(() => {
  resetRefreshFlights();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('sessionCookieName', () => {
  it('is the cookie the Logto SDK keeps the session in', () => {
    // Arrange: the shared test config
    // Act
    const name = sessionCookieName(config);
    // Assert
    expect(name).toBe('logto_app123');
  });
});

describe('refreshSession', () => {
  it('does nothing and calls nobody when there is no session cookie', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    // Act
    const outcome = await refreshSession(new Headers(), config, RESOURCE);
    // Assert
    expect(outcome).toEqual({ kind: 'none' });
    expect(logto.tokenBodies).toHaveLength(0);
  });

  it('does nothing while the access token in the cookie is still good', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const headers = await sessionHeaders({ expiresInSec: 1800 });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome).toEqual({ kind: 'none' });
    expect(logto.tokenBodies).toHaveLength(0);
  });

  it('refreshes an expired access token and hands back the cookie that persists it, new refresh token included', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const headers = await sessionHeaders({ expiresInSec: -30, refreshToken: 'rt-old' });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome.kind).toBe('fresh');
    if (outcome.kind !== 'fresh') return;
    expect(logto.tokenBodies).toHaveLength(1);
    expect(logto.tokenBodies[0].get('grant_type')).toBe('refresh_token');
    expect(logto.tokenBodies[0].get('refresh_token')).toBe('rt-old');
    const saved = await unseal(setCookieValue(outcome.setCookie, NAME)!);
    expect(saved.refreshToken).toBe('rt-new');
    const tokens = JSON.parse(saved.accessToken) as Record<string, { token: string; expiresAt: number }>;
    expect(tokens[`@${RESOURCE}`].token).toBe('at-new');
    expect(tokens[`@${RESOURCE}`].expiresAt).toBeGreaterThan(nowSec() + 3000);
  });

  it('renews an access token that is about to run out, so the page cannot find it expired mid-render', async () => {
    // Arrange: the cookie still says valid, the JWT has 30 s left
    const logto = fakeLogto(() => rotated('rt-new'));
    const headers = await sessionHeaders({ expiresInSec: 30, accessToken: jwtExpiringIn(30) });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome.kind).toBe('fresh');
    expect(logto.tokenBodies).toHaveLength(1);
  });

  it('leaves an access token with plenty of life alone', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const headers = await sessionHeaders({ expiresInSec: 1800, accessToken: jwtExpiringIn(1800) });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome).toEqual({ kind: 'none' });
    expect(logto.tokenBodies).toHaveLength(0);
  });

  it('sets the cookie https-only and unreadable by scripts', async () => {
    // Arrange
    fakeLogto(() => rotated('rt-new'));
    const headers = await sessionHeaders({ expiresInSec: -30 });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    if (outcome.kind !== 'fresh') throw new Error('expected a refresh');
    const line = outcome.setCookie.find(l => l.startsWith(`${NAME}=`))!;
    expect(line).toMatch(/HttpOnly/i);
    expect(line).toMatch(/Secure/i);
    expect(line).toMatch(/SameSite=lax/i);
    expect(line).toMatch(/Path=\//i);
  });

  it('reports a session that Logto refuses (revoked, expired or reused refresh token) as dead', async () => {
    // Arrange
    fakeLogto(() => oidcError('invalid_grant', 'refresh token already used', 400));
    const headers = await sessionHeaders({ expiresInSec: -30 });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome).toEqual({ kind: 'dead' });
  });

  it('keeps the session when Logto cannot be reached or errors out', async () => {
    // Arrange
    fakeLogto(() => json({ error: 'server_error' }, 503));
    const headers = await sessionHeaders({ expiresInSec: -30 });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome).toEqual({ kind: 'error' });
  });

  it('keeps the session when the network is down', async () => {
    // Arrange
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );
    const headers = await sessionHeaders({ expiresInSec: -30 });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome).toEqual({ kind: 'error' });
  });

  it('leaves a half-made session (no refresh or id token yet) alone', async () => {
    // Arrange
    const logto = fakeLogto(() => rotated('rt-new'));
    const headers = new Headers({ cookie: `${NAME}=${encodeURIComponent(await seal({ signInSession: '{}' }))}` });
    // Act
    const outcome = await refreshSession(headers, config, RESOURCE);
    // Assert
    expect(outcome).toEqual({ kind: 'none' });
    expect(logto.tokenBodies).toHaveLength(0);
  });
});

describe('refreshOnce', () => {
  const fresh: RefreshOutcome = { kind: 'fresh', setCookie: ['a=b'] };

  it('runs one refresh for requests that arrive together with the same cookie', async () => {
    // Arrange
    let release: (v: RefreshOutcome) => void = () => {};
    const run = vi.fn(() => new Promise<RefreshOutcome>(r => (release = r)));
    // Act
    const all = Promise.all([refreshOnce('cookie-1', run), refreshOnce('cookie-1', run), refreshOnce('cookie-1', run)]);
    release(fresh);
    const outcomes = await all;
    // Assert
    expect(run).toHaveBeenCalledTimes(1);
    expect(outcomes).toEqual([fresh, fresh, fresh]);
  });

  it('keeps answering requests that still carry the replaced cookie, for a short while', async () => {
    // Arrange
    let clock = 1_000;
    const run = vi.fn(async () => fresh);
    await refreshOnce('cookie-1', run, () => clock);
    // Act
    clock += 10_000;
    const straggler = await refreshOnce('cookie-1', run, () => clock);
    // Assert
    expect(straggler).toEqual(fresh);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('forgets a finished refresh after the window, so a later cookie value is a new refresh', async () => {
    // Arrange
    let clock = 1_000;
    const run = vi.fn(async () => fresh);
    await refreshOnce('cookie-1', run, () => clock);
    // Act
    clock += 21_000;
    await refreshOnce('cookie-1', run, () => clock);
    // Assert
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('never evicts a refresh that is still running, however slow, so it is not repeated', async () => {
    // Arrange
    let clock = 1_000;
    let release: (v: RefreshOutcome) => void = () => {};
    const run = vi.fn(() => new Promise<RefreshOutcome>(r => (release = r)));
    const first = refreshOnce('cookie-1', run, () => clock);
    // Act: a straggler arrives long after the window, while the first is still waiting on Logto
    clock += 60_000;
    const second = refreshOnce('cookie-1', run, () => clock);
    release(fresh);
    // Assert
    expect(run).toHaveBeenCalledTimes(1);
    expect(await first).toEqual(fresh);
    expect(await second).toEqual(fresh);
  });

  it('does not mix up different cookies', async () => {
    // Arrange
    const run = vi.fn(async () => fresh);
    // Act
    await Promise.all([refreshOnce('cookie-1', run), refreshOnce('cookie-2', run)]);
    // Assert
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('does not remember a failure or a no-op: the next request tries again', async () => {
    // Arrange
    const run = vi
      .fn<() => Promise<{ kind: 'none' } | { kind: 'error' }>>()
      .mockResolvedValueOnce({ kind: 'error' })
      .mockResolvedValueOnce({ kind: 'none' })
      .mockResolvedValue({ kind: 'none' });
    // Act
    const first = await refreshOnce('cookie-1', run);
    await Promise.resolve();
    const second = await refreshOnce('cookie-1', run);
    await Promise.resolve();
    const third = await refreshOnce('cookie-1', run);
    // Assert
    expect(first).toEqual({ kind: 'error' });
    expect(second).toEqual({ kind: 'none' });
    expect(third).toEqual({ kind: 'none' });
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('turns a thrown error into an error outcome instead of rejecting', async () => {
    // Arrange
    const run = vi.fn(async () => {
      throw new Error('boom');
    });
    // Act
    const outcome = await refreshOnce('cookie-1', run);
    // Assert
    expect(outcome).toEqual({ kind: 'error' });
  });
});

describe('setCookieValue', () => {
  it('reads the value of the last line that sets the cookie', () => {
    // Arrange
    const lines = [`${NAME}=first; Path=/`, 'other=zzz; Path=/', `${NAME}=second%3D; Path=/; HttpOnly`];
    // Act
    const value = setCookieValue(lines, NAME);
    // Assert
    expect(value).toBe('second%3D');
  });

  it('returns null when nothing sets it', () => {
    // Arrange
    const lines = ['other=zzz; Path=/'];
    // Act
    const value = setCookieValue(lines, NAME);
    // Assert
    expect(value).toBeNull();
  });
});
