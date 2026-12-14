import type { NextRequest } from 'next/server';
import { fakeCard } from '@/features/cards/fake-airwallex';
import { getSession } from '@/lib/auth/session';
import { airwallexEnv, authMockEnabled, fakeAirwallexUrl } from '@/lib/env.server';

export const dynamic = 'force-dynamic';

/** AIRWALLEX_ENV=fake only; see features/cards/fake-airwallex.ts. */
export function POST(request: NextRequest) {
  return fakeCard(request, {
    nodeEnv: process.env.NODE_ENV,
    airwallexEnv: () => {
      try {
        return airwallexEnv();
      } catch {
        return null;
      }
    },
    authenticated: async () => authMockEnabled() || (await getSession()) != null,
    upstreamUrl: fakeAirwallexUrl,
    fetch,
  });
}
