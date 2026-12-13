/**
 * Roles come from the `roles` claim (zinc reads the same claim). The access
 * token is authoritative; the ID token's `roles` (UserScope.Roles) is the
 * fallback for a Logto tenant that has no custom access-token claim yet.
 */
export function rolesFromClaims(...claims: Array<Record<string, unknown> | null | undefined>): string[] {
  for (const c of claims) {
    const roles = c?.roles;
    if (Array.isArray(roles)) return roles.filter((r): r is string => typeof r === 'string');
    if (typeof roles === 'string' && roles.length > 0) return roles.split(/[\s,]+/).filter(Boolean);
  }
  return [];
}

export const isAdmin = (roles: readonly string[]) => roles.includes('admin');
export const isOwner = (roles: readonly string[]) => roles.includes('owner');

/** Order-insensitive equality, used to decide whether zinc's copy of the user is stale. */
export function sameRoles(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const x = [...a].sort();
  const y = [...b].sort();
  return x.every((v, i) => v === y[i]);
}
