import 'server-only';
import { z } from 'zod';
import { edgeProblem, type PortalSettings } from '@/lib/api/edge-problem';

/**
 * Test hook for AIRWALLEX_ENV=fake: stands in for the customer's visit to Airwallex's hosted page: it asks the local fake
 * Airwallex (zinc scripts/fake-airwallex) to confirm the setup's amount-0 intent with a test card, which creates the VERIFIED
 * consent (it inherits the intent's metadata).
 * Off (404) in every other environment, and never built into a production run.
 *
 * Every refusal is an `application/problem+json` Problem written by the edge helper (Errors and
 * Problems 1.3), including when the fixture is disabled.
 */
const body = z.object({
  customerId: z.string().min(1).max(100),
  intentId: z.string().min(1).max(100),
  last4: z.string().regex(/^\d{4}$/),
  brand: z.enum(['visa', 'mastercard', 'amex']).default('visa'),
});

export interface FakeCardDeps {
  nodeEnv: string | undefined;
  /** The Airwallex env, or null when it is not configured. */
  airwallexEnv: () => string | null;
  /** True when a user is signed in (or the mock auth is on). */
  authenticated: () => Promise<boolean>;
  upstreamUrl: () => string;
  fetch: typeof fetch;
  settings?: PortalSettings;
}

export async function fakeCard(request: Request, deps: FakeCardDeps): Promise<Response> {
  const problem = (id: Parameters<typeof edgeProblem>[0], detail?: string) => edgeProblem(id, detail, deps.settings);
  if (deps.nodeEnv === 'production') return problem('not_found');
  if (deps.airwallexEnv() !== 'fake') return problem('not_found');
  if (!(await deps.authenticated())) return problem('session_expired');

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return problem('invalid_request', 'customerId, intentId and a four-digit last4 are required');
  const { customerId, intentId, last4, brand } = parsed.data;

  let upstream: Response;
  try {
    upstream = await deps.fetch(`${deps.upstreamUrl()}/_fake/cards`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ customerId, last4, brand, intentId }),
      cache: 'no-store',
    });
  } catch {
    return problem('upstream_unreachable', 'The fake Airwallex could not be reached');
  }
  const consent = (await upstream.json().catch(() => null)) as { id?: string } | null;
  if (!upstream.ok || !consent?.id) return problem('upstream_refused', 'The fake Airwallex refused the consent');
  return Response.json({ consentId: consent.id });
}
