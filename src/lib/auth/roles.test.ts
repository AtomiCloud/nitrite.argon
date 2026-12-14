import { describe, expect, it } from 'vitest';
import { isAdmin, isOwner, rolesFromClaims, sameRoles } from './roles';

describe('rolesFromClaims', () => {
  it('prefers the first claims object that carries roles', () => {
    // Arrange: inputs are inline
    // Act
    const roles = rolesFromClaims({ roles: ['admin'] }, { roles: ['owner'] });
    // Assert
    expect(roles).toEqual(['admin']);
  });
  it('falls back to later claims when the access token has none', () => {
    // Arrange: inputs are inline
    // Act
    const roles = rolesFromClaims({ sub: 'u' }, { roles: ['owner'] });
    // Assert
    expect(roles).toEqual(['owner']);
  });
  it('accepts a space or comma separated string', () => {
    // Arrange: inputs are inline
    // Act
    const spaceSeparated = rolesFromClaims({ roles: 'admin owner' });
    const commaSeparated = rolesFromClaims({ roles: 'admin,owner' });
    // Assert
    expect(spaceSeparated).toEqual(['admin', 'owner']);
    expect(commaSeparated).toEqual(['admin', 'owner']);
  });
  it('drops non-string entries and returns [] when nothing is present', () => {
    // Arrange: inputs are inline
    // Act
    const stringsOnly = rolesFromClaims({ roles: ['admin', 1, null] });
    const none = rolesFromClaims(null, undefined, {});
    // Assert
    expect(stringsOnly).toEqual(['admin']);
    expect(none).toEqual([]);
  });
});

describe('role helpers', () => {
  it('detects admin and owner', () => {
    // Arrange: inputs are inline
    // Act
    const adminIsAdmin = isAdmin(['admin']);
    const adminIsOwner = isOwner(['admin']);
    const ownerIsOwner = isOwner(['owner']);
    // Assert
    expect(adminIsAdmin).toBe(true);
    expect(adminIsOwner).toBe(false);
    expect(ownerIsOwner).toBe(true);
  });
  it('compares role sets regardless of order', () => {
    // Arrange: inputs are inline
    // Act
    const reordered = sameRoles(['a', 'b'], ['b', 'a']);
    const different = sameRoles(['a'], ['a', 'b']);
    const bothEmpty = sameRoles([], []);
    // Assert
    expect(reordered).toBe(true);
    expect(different).toBe(false);
    expect(bothEmpty).toBe(true);
  });
});
