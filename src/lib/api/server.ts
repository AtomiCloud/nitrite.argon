import 'server-only';
import { Api } from '@/lib/api/core/Api';
import { zincApiUrl } from '@/lib/env.server';

/**
 * zinc client for server components, route handlers and server actions.
 * The bearer token stays on the server: the browser never sees it.
 */
export function zincApi(accessToken: string | null): Api<unknown> {
  return new Api({
    baseUrl: zincApiUrl(),
    // zinc data is per-user and live; never let Next cache it.
    baseApiParams: { cache: 'no-store' },
    securityWorker: () => (accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
  });
}
