/**
 * Response header (value "1") that tells the browser's zinc client the SESSION is over, as opposed to zinc refusing
 * one request for its own reasons: the proxy sets it when Logto refused the refresh token, and the /api/zinc route sets
 * it when zinc rejected a bearer token we did send. Only then does a 401 send the visitor through sign-in again.
 */
export const SESSION_ENDED_HEADER = 'x-argon-session-ended';
