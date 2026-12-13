import { decodeJwt } from 'jose';
import type { UpdateUserReq } from '@/lib/api/core/data-contracts';

/** True when a JWT is missing, unreadable, or expires within `skewSeconds`. */
export function jwtExpired(token: string | null | undefined, now: Date = new Date(), skewSeconds = 30): boolean {
  if (!token) return true;
  try {
    const { exp } = decodeJwt(token);
    return typeof exp !== 'number' || exp * 1000 <= now.getTime() + skewSeconds * 1000;
  } catch {
    return true;
  }
}

/**
 * Body for zinc's PUT User/{id} sync. zinc validates body tokens (JWKS,
 * issuer, expiry, sub == bearer sub) and mirrors roles from the BEARER, so
 * the body tokens are optional: send them only while the ID token from this
 * same Logto session is still fresh, otherwise send none.
 */
export function syncBody(
  session: { accessToken: string; idToken: string | null },
  username: string | null | undefined,
  now: Date = new Date(),
): UpdateUserReq {
  if (jwtExpired(session.idToken, now) || jwtExpired(session.accessToken, now)) return { username };
  return { username, accessToken: session.accessToken, idToken: session.idToken };
}
