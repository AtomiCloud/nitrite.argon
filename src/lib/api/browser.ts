'use client';
import { Api } from '@/lib/api/core/Api';

/**
 * zinc client for client components. Calls go to this app's /api/zinc proxy,
 * which attaches the signed-in user's token server-side (see
 * src/app/api/zinc/[...path]/route.ts). Same generated methods as the server.
 */
let instance: Api<unknown> | null = null;

export function browserApi(): Api<unknown> {
  if (instance == null) {
    instance = new Api({ baseUrl: '/api/zinc', baseApiParams: { credentials: 'same-origin' } });
  }
  return instance;
}
