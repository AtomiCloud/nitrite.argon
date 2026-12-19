import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { decodeJwt } from 'jose';
import LogtoClient, { getAccessTokenRSC, getLogtoContext } from '@logto/next/server-actions';
import { authMockEnabled, signInEnabled } from '@/lib/env.server';
import { apiResource, logtoConfig } from './logto';
import { rolesFromClaims } from './roles';

/** The signed-in Logto user, as this request sees it. Server-only. */
export interface Session {
  userId: string;
  email: string | null;
  name: string | null;
  picture: string | null;
  roles: string[];
  /** Bearer for zinc (audience = LOGTO_API_RESOURCE). Never sent to the browser. */
  accessToken: string;
  /** Raw ID token; zinc's user create/update reads email + verification from it. */
  idToken: string | null;
}

export const MOCK_USER_ID = 'mock-user-0001';

/**
 * Dev/e2e only (AUTH_MOCK=1): the `ss-mock-user` cookie overrides the mock
 * user id, so tests can be an UNREGISTERED viewer (mock zinc 404s any id other
 * than MOCK_USER_ID). Never read outside mock auth.
 */
export const MOCK_USER_COOKIE = 'ss-mock-user';

async function mockSession(): Promise<Session> {
  const override = (await cookies()).get(MOCK_USER_COOKIE)?.value;
  const roles = (process.env.AUTH_MOCK_ROLES ?? '')
    .split(',')
    .map(r => r.trim())
    .filter(Boolean);
  return {
    userId: override && /^[A-Za-z0-9_-]{1,64}$/.test(override) ? override : MOCK_USER_ID,
    email: 'traveller@example.com',
    name: 'Mock Traveller',
    picture: null,
    roles,
    // the user id rides on the token for an overridden user, so the mock zinc can tell who is creating a profile
    accessToken: override ? `mock-access-token:${override}` : 'mock-access-token',
    idToken: 'mock-id-token',
  };
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

/**
 * Read the Logto session from cookies. Cached per request. Returns null when
 * signed out, or when the access token can no longer be obtained (the user
 * then signs in again; Logto's own SSO session usually makes that silent).
 *
 * RSC cannot write cookies, so it must never be the one to refresh: src/proxy.ts
 * refreshes an expired access token first (where the cookie CAN be written), so
 * by the time a page renders the cookie already holds a fresh one. The refresh
 * below only runs if that proxy step could not reach Logto.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  if (authMockEnabled()) return await mockSession();
  if (!signInEnabled()) return null;

  const config = logtoConfig();
  const ctx = await getLogtoContext(config);
  if (!ctx.isAuthenticated || ctx.claims == null) return null;

  let accessToken: string;
  try {
    accessToken = await getAccessTokenRSC(config, apiResource());
  } catch {
    return null;
  }

  let idToken: string | null = null;
  try {
    const node = await new LogtoClient(config).createNodeClient({ ignoreCookieChange: true });
    idToken = await node.getIdToken();
  } catch {
    idToken = null;
  }

  const claims = ctx.claims as unknown as Record<string, unknown>;
  const access = decodeJwt(accessToken) as Record<string, unknown>;
  return {
    userId: str(access.sub) ?? str(claims.sub) ?? '',
    email: str(claims.email),
    name: str(claims.name) ?? str(claims.username),
    picture: str(claims.picture),
    roles: rolesFromClaims(access, claims),
    accessToken,
    idToken,
  };
});
