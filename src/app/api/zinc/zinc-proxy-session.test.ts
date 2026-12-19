import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { SESSION_ENDED_HEADER } from '@/lib/auth/session-ended';

vi.mock('server-only', () => ({}));
const getAccessToken = vi.fn();
vi.mock('@logto/next/server-actions', () => ({ getAccessToken }));

const ENV = {
  APP_BASE_URL: 'https://site.example',
  ZINC_API_URL: 'http://zinc',
  LOGTO_ENDPOINT: 'https://auth.example',
  LOGTO_APP_ID: 'app',
  LOGTO_APP_SECRET: 'secret',
  LOGTO_API_RESOURCE: 'https://api.example',
  LOGTO_COOKIE_SECRET: 'x'.repeat(32),
  ERROR_PORTAL_URL: 'https://errors.example',
  LANDSCAPE: 'lapras',
};
const saved = { ...process.env };

const call = async () => {
  const { GET } = await import('./[...path]/route');
  const req = new NextRequest('https://site.example/api/zinc/api/v1/User/u1');
  return GET(req, { params: Promise.resolve({ path: ['api', 'v1', 'User', 'u1'] }) });
};

beforeEach(() => {
  Object.assign(process.env, ENV);
  delete process.env.AUTH_MOCK;
});
afterEach(() => {
  for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
  Object.assign(process.env, saved);
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('/api/zinc proxy: telling the browser the session is over', () => {
  it('marks a 401 for a bearer we sent: zinc refused the token, so the session is over', async () => {
    // Arrange
    getAccessToken.mockResolvedValue('at');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 401 })),
    );
    // Act
    const res = await call();
    // Assert
    expect(res.status).toBe(401);
    expect(res.headers.get(SESSION_ENDED_HEADER)).toBe('1');
  });

  it('does not mark a 401 for a visitor who sent no token (not signed in is not a stale session)', async () => {
    // Arrange
    getAccessToken.mockRejectedValue(new Error('not authenticated'));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 401 })),
    );
    // Act
    const res = await call();
    // Assert
    expect(res.status).toBe(401);
    expect(res.headers.get(SESSION_ENDED_HEADER)).toBeNull();
  });

  it('does not mark other statuses', async () => {
    // Arrange
    getAccessToken.mockResolvedValue('at');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 403 })),
    );
    // Act
    const res = await call();
    // Assert
    expect(res.headers.get(SESSION_ENDED_HEADER)).toBeNull();
  });
});
