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

/**
 * Is the phone tab bar on screen? Only for registered viewers, and not on checkout (it has its own sticky
 * total bar; two fixed bars would crowd the thumb zone). The header's phone menu button covers the rest.
 */
export function tabBarVisible(registered: boolean, pathname: string): boolean {
  return registered && !within(pathname, '/bookings/purchase') && !within(pathname, '/cart');
}
