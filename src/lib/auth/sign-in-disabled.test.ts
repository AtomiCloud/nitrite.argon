import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const redirect = vi.fn((to: string) => {
  throw new Error(`REDIRECT ${to}`);
});
vi.mock('next/navigation', () => ({ redirect }));
const handleSignIn = vi.fn();
const signIn = vi.fn();
const signOut = vi.fn();
const getAccessToken = vi.fn();
const getLogtoContext = vi.fn();
vi.mock('@logto/next/server-actions', () => ({
  default: class {},
  handleSignIn,
  signIn,
  signOut,
  getAccessToken,
  getAccessTokenRSC: vi.fn(),
  getLogtoContext,
}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('react', async () => ({ ...(await vi.importActual<typeof import('react')>('react')), cache: <T>(f: T) => f }));

const ENV = {
  APP_BASE_URL: 'https://site.example',
  ZINC_API_URL: 'http://zinc',
  LOGTO_ENDPOINT: 'https://auth.example',
  LOGTO_APP_ID: '',
  LOGTO_APP_SECRET: '',
  LOGTO_API_RESOURCE: 'https://api.example',
  LOGTO_COOKIE_SECRET: 'x'.repeat(32),
  ERROR_PORTAL_URL: 'https://errors.example',
  LANDSCAPE: 'lapras',
};
const saved = { ...process.env };

beforeEach(async () => {
  Object.assign(process.env, ENV);
  delete process.env.AUTH_MOCK;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { resetSignInNotice } = await import('@/lib/env.server');
  resetSignInNotice();
  vi.clearAllMocks();
});
afterEach(() => {
  for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
  Object.assign(process.env, saved);
  vi.restoreAllMocks();
});

describe('with the Logto app not configured (G13)', () => {
  it('/sign-in sends the visitor to the explanatory page and never starts a Logto sign-in', async () => {
    // Arrange
    const { GET } = await import('@/app/sign-in/route');
    // Act
    const run = () => GET(new Request('https://site.example/sign-in?returnTo=/schedules'));
    // Assert
    await expect(run()).rejects.toThrow('REDIRECT /sign-in/unavailable');
    expect(signIn).not.toHaveBeenCalled();
  });

  it('/callback sends the visitor to the explanatory page and never handles a sign-in', async () => {
    // Arrange
    const { GET } = await import('@/app/callback/route');
    // Act
    const run = () => GET(new Request('https://site.example/callback?code=x'));
    // Assert
    await expect(run()).rejects.toThrow('REDIRECT /sign-in/unavailable');
    expect(handleSignIn).not.toHaveBeenCalled();
  });

  it('/sign-out goes home without calling Logto', async () => {
    // Arrange
    const { POST } = await import('@/app/sign-out/route');
    // Act
    const run = () => POST();
    // Assert
    await expect(run()).rejects.toThrow('REDIRECT /');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('the keepalive answers a session_expired Problem without calling Logto', async () => {
    // Arrange
    const { POST } = await import('@/app/api/auth/keepalive/route');
    // Act
    const res = await POST();
    // Assert
    expect(res.status).toBe(401);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect(getAccessToken).not.toHaveBeenCalled();
  });

  it('everyone is anonymous: no session and no Logto call', async () => {
    // Arrange
    const { getSession } = await import('@/lib/auth/session');
    // Act
    const session = await getSession();
    // Assert
    expect(session).toBeNull();
    expect(getLogtoContext).not.toHaveBeenCalled();
  });

  it('says so once in the log however many requests arrive', async () => {
    // Arrange
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { getSession } = await import('@/lib/auth/session');
    // Act
    await getSession();
    await getSession();
    await getSession();
    // Assert
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('Sign-in is disabled');
  });
});

describe('with the Logto app configured', () => {
  it('/sign-in starts the Logto sign-in as before', async () => {
    // Arrange
    process.env.LOGTO_APP_ID = 'app';
    process.env.LOGTO_APP_SECRET = 'secret';
    const { GET } = await import('@/app/sign-in/route');
    // Act
    await GET(new Request('https://site.example/sign-in?returnTo=/schedules'));
    // Assert
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(redirect).not.toHaveBeenCalled();
  });
});
