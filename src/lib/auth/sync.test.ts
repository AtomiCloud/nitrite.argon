import { describe, expect, it } from 'vitest';
import { jwtExpired, syncBody } from './sync';

function jwt(exp: number): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64({ sub: 'u1', exp })}.sig`;
}
const now = new Date('2027-01-01T00:00:00Z');
const sec = (d: Date) => Math.floor(d.getTime() / 1000);

describe('jwtExpired', () => {
  it('treats missing or garbage tokens as expired', () => {
    // Arrange: inputs are inline
    // Act
    const missingIsExpired = jwtExpired(null, now);
    const garbageIsExpired = jwtExpired('not-a-jwt', now);
    // Assert
    expect(missingIsExpired).toBe(true);
    expect(garbageIsExpired).toBe(true);
  });
  it('applies a skew so nearly-expired tokens are not sent', () => {
    // Arrange
    const nearlyExpired = jwt(sec(now) + 10);
    const fresh = jwt(sec(now) + 3600);
    // Act
    const nearlyExpiredIsExpired = jwtExpired(nearlyExpired, now);
    const freshIsExpired = jwtExpired(fresh, now);
    // Assert
    expect(nearlyExpiredIsExpired).toBe(true);
    expect(freshIsExpired).toBe(false);
  });
});

describe('syncBody', () => {
  it('sends both tokens while fresh (argon payload)', () => {
    // Arrange
    const s = { accessToken: jwt(sec(now) + 3600), idToken: jwt(sec(now) + 3600) };
    // Act
    const body = syncBody(s, 'traveller', now);
    // Assert
    expect(body).toEqual({ username: 'traveller', ...s });
  });
  it('omits body tokens when the ID token is stale (zinc then mirrors from the bearer)', () => {
    // Arrange
    const s = { accessToken: jwt(sec(now) + 3600), idToken: jwt(sec(now) - 5) };
    // Act
    const staleBody = syncBody(s, 'traveller', now);
    const withoutIdTokenBody = syncBody({ ...s, idToken: null }, 'traveller', now);
    // Assert
    expect(staleBody).toEqual({ username: 'traveller' });
    expect(withoutIdTokenBody).toEqual({ username: 'traveller' });
  });
});
