/** Is `pathname` inside `prefix` (segment-aware: /bookings does not match /bookingsx)? */
function within(pathname: string, prefix: string): boolean {
  if (prefix === '/') return pathname === '/';
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Current-page test for nav links: the href path (query ignored) plus extra matches, minus exclusions. */
export function isActive(pathname: string, href: string, match: string[] = [], exclude: string[] = []): boolean {
  if (exclude.some(p => within(pathname, p))) return false;
  return [href.split('?')[0], ...match].some(p => within(pathname, p));
}
