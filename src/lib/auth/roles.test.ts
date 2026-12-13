import { describe, expect, it } from 'vitest';
import { isAdmin, isOwner, rolesFromClaims, sameRoles } from './roles';

describe('rolesFromClaims', () => {
  it('prefers the first claims object that carries roles', () => {
    expect(rolesFromClaims({ roles: ['admin'] }, { roles: ['owner'] })).toEqual(['admin']);
  });
  it('falls back to later claims when the access token has none', () => {
    expect(rolesFromClaims({ sub: 'u' }, { roles: ['owner'] })).toEqual(['owner']);
  });
  it('accepts a space or comma separated string', () => {
    expect(rolesFromClaims({ roles: 'admin owner' })).toEqual(['admin', 'owner']);
    expect(rolesFromClaims({ roles: 'admin,owner' })).toEqual(['admin', 'owner']);
  });
  it('drops non-string entries and returns [] when nothing is present', () => {
    expect(rolesFromClaims({ roles: ['admin', 1, null] })).toEqual(['admin']);
    expect(rolesFromClaims(null, undefined, {})).toEqual([]);
  });
});

describe('role helpers', () => {
  it('detects admin and owner', () => {
    expect(isAdmin(['admin'])).toBe(true);
    expect(isOwner(['admin'])).toBe(false);
    expect(isOwner(['owner'])).toBe(true);
  });
  it('compares role sets regardless of order', () => {
    expect(sameRoles(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameRoles(['a'], ['a', 'b'])).toBe(false);
    expect(sameRoles([], [])).toBe(true);
  });
});
