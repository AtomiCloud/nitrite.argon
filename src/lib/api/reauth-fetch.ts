/**
 * A 401 from the /api/zinc proxy means the session is over (the proxy found no usable token: the refresh token was
 * revoked or expired, or the access token was refused). Retrying cannot help, and most views only show a generic
 * failure, so send the browser through sign-in once: Logto's own session usually makes that silent and the visitor
 * lands back on the same page with a fresh session.
 */
export function withReauth(
  doFetch: typeof fetch,
  reauth: (returnTo: string) => void,
  currentPath: () => string,
): typeof fetch {
  let started = false;
  return async (...args) => {
    const res = await doFetch(...args);
    if (res.status === 401 && !started) {
      started = true;
      reauth(currentPath());
    }
    return res;
  };
}
