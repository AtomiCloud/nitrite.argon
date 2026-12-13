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
    expect(jwtExpired(null, now)).toBe(true);
    expect(jwtExpired('not-a-jwt', now)).toBe(true);
  });
  it('applies a skew so nearly-expired tokens are not sent', () => {
    expect(jwtExpired(jwt(sec(now) + 10), now)).toBe(true);
    expect(jwtExpired(jwt(sec(now) + 3600), now)).toBe(false);
  });
});

describe('syncBody', () => {
  it('sends both tokens while fresh (argon payload)', () => {
    const s = { accessToken: jwt(sec(now) + 3600), idToken: jwt(sec(now) + 3600) };
    expect(syncBody(s, 'traveller', now)).toEqual({ username: 'traveller', ...s });
  });
  it('omits body tokens when the ID token is stale (zinc then mirrors from the bearer)', () => {
    const s = { accessToken: jwt(sec(now) + 3600), idToken: jwt(sec(now) - 5) };
    expect(syncBody(s, 'traveller', now)).toEqual({ username: 'traveller' });
    expect(syncBody({ ...s, idToken: null }, 'traveller', now)).toEqual({ username: 'traveller' });
  });
});
