export interface UserFilters {
  username: string;
  userId: string;
  email: string;
}

/** Query string for the filters; empty values are omitted (argon `triggerSearch`). */
export function filtersToQuery(f: UserFilters): string {
  const p = new URLSearchParams();
  if (f.username) p.set('username', f.username);
  if (f.userId) p.set('userId', f.userId);
  if (f.email) p.set('email', f.email);
  const s = p.toString();
  return s ? `?${s}` : '';
}
