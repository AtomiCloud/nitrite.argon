import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { airwallexEnv, authMockEnabled, fakeAirwallexUrl } from '@/lib/env.server';

export const dynamic = 'force-dynamic';

/**
 * Test hook for AIRWALLEX_ENV=fake: stands in for the browser's 3DS card step by asking the local fake
 * Airwallex (zinc scripts/fake-airwallex) for a VERIFIED consent that carries our setup_ref.
 * Off (404) in every other environment, and never built into a production run.
 */
const body = z.object({
  customerId: z.string().min(1).max(100),
  setupRef: z.string().min(1).max(100),
  last4: z.string().regex(/^\d{4}$/),
  brand: z.enum(['visa', 'mastercard', 'amex']).default('visa'),
});

const off = () => new NextResponse(null, { status: 404 });

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') return off();
  let env;
  try {
    env = airwallexEnv();
  } catch {
    return off();
  }
  if (env !== 'fake') return off();
  if (!authMockEnabled() && (await getSession()) == null) return new NextResponse(null, { status: 401 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const { customerId, setupRef, last4, brand } = parsed.data;

  let upstream: Response;
  try {
    upstream = await fetch(`${fakeAirwallexUrl()}/_fake/cards`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ customerId, last4, brand, metadata: { setup_ref: setupRef } }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ error: 'fake airwallex unreachable' }, { status: 502 });
  }
  const consent = (await upstream.json().catch(() => null)) as { id?: string } | null;
  if (!upstream.ok || !consent?.id) return NextResponse.json({ error: 'fake airwallex refused' }, { status: 502 });
  return NextResponse.json({ consentId: consent.id });
}
