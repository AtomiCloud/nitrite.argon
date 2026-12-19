'use client';
import { Api } from '@/lib/api/core/Api';
import { signInAgain } from '@/features/account/sign-in-again';
import { withReauth } from './reauth-fetch';

/**
 * zinc client for client components. Calls go to this app's /api/zinc proxy,
 * which attaches the signed-in user's token server-side (see
 * src/app/api/zinc/[...path]/route.ts). Same generated methods as the server.
 * A 401 (session over) sends the browser through sign-in once (see reauth-fetch.ts).
 */
let instance: Api<unknown> | null = null;

export function browserApi(): Api<unknown> {
  if (instance == null) {
    instance = new Api({
      baseUrl: '/api/zinc',
      baseApiParams: { credentials: 'same-origin' },
      customFetch: withReauth(
        (...args) => fetch(...args),
        signInAgain,
        () => window.location.pathname + window.location.search,
      ),
    });
  }
  return instance;
}
