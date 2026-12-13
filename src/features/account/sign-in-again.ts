/**
 * Send the browser through Logto sign-in again (stale session: a 401 from the
 * zinc proxy). /sign-in is a route handler that redirects off-site, so it needs
 * a full-page navigation; router.push() would try to render it as a page.
 */
export function signInAgain(returnTo: string): void {
  const url = `/sign-in?${new URLSearchParams({ returnTo })}`;
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- route handler, not a page
  window.location.href = url;
}
