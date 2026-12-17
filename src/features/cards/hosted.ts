import { localProblem, type ApiResult } from '@/lib/api/problem';
import type { AirwallexEnv } from '@/lib/env.shared';
import { sdkEnv } from '@/lib/env.shared';
import type { CardSetup } from './model';

/**
 * Saving a card on Airwallex's HOSTED page (no card element on our site): zinc's `POST Card/setup` returns an
 * amount-0 intent; the browser sends the customer to Airwallex with `redirectToCheckout`, and Airwallex returns them
 * to `/payment-methods?setup=<id>`. Two sources: the real SDK (demo/prod, 3DS forced by zinc on the intent) and the
 * local fake (env=fake: a test form calls our dev route, which asks the fake Airwallex to confirm the intent, then
 * the page is "returned to" exactly like the real redirect).
 */

export const RETURN_PATH = '/payment-methods';
/** The brand mark Airwallex shows top-left of its page: must be served publicly over HTTPS by the deployed site. */
export const LOGO_PATH = '/brand/logo-512.png';
export const FAKE_CARDS = ['4242', '0002', '9995', '3220', '0119', '0341'] as const;

export interface HostedMessages {
  sdk: string;
  create: string;
}

export type HostedLocale = 'en' | 'ms' | 'zh';

export interface HostedContext {
  origin: string;
  env: Exclude<AirwallexEnv, 'fake'>;
  locale: HostedLocale;
  /** Where to send the customer afterwards (a same-site path); shown as "continue" on the return page. */
  next?: string;
}

/** A same-site relative path, or null: never an absolute or protocol-relative URL. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  if (next.startsWith(RETURN_PATH)) return null;
  return next.length > 512 ? null : next;
}

/** The two return URLs. Airwallex appends `&id=<intentId>&type=SUCCESS_URL` to the success one: never trusted. */
export function returnUrls(origin: string, setupId: string, next?: string) {
  const base = new URLSearchParams({ setup: setupId });
  const n = safeNext(next);
  if (n) base.set('next', n);
  const success = `${origin}${RETURN_PATH}?${base.toString()}`;
  return { successUrl: success, cancelUrl: `${success}&cancelled=1` };
}

/** The brand look of the hosted page (the palette of our theme: ink on cream, light mode). */
export const HOSTED_APPEARANCE = {
  mode: 'light' as const,
  variables: { colorBrand: '#15295A', colorBackground: '#FFFDF9', colorText: '#15295A' },
};

/** Exactly what `payments.redirectToCheckout` is called with. */
export function hostedRequest(setup: CardSetup, ctx: HostedContext) {
  const { successUrl, cancelUrl } = returnUrls(ctx.origin, setup.setupId, ctx.next);
  return {
    intent_id: setup.intentId,
    client_secret: setup.clientSecret,
    customer_id: setup.customerId,
    currency: setup.currency,
    country_code: setup.countryCode,
    // merchant-triggered, unscheduled: zinc charges this card later without the customer present
    payment_consent: { next_triggered_by: 'merchant' as const, merchant_trigger_reason: 'unscheduled' as const },
    submitType: 'save' as const,
    successUrl,
    cancelUrl,
    logoUrl: `${ctx.origin}${LOGO_PATH}`,
    appearance: HOSTED_APPEARANCE,
    locale: ctx.locale,
  };
}

/** The slice of the Airwallex components SDK we use; also what tests fake. */
export interface AirwallexSdk {
  init(options: { env: 'demo' | 'prod'; enabledElements: string[] }): Promise<{
    payments?: { redirectToCheckout(request: ReturnType<typeof hostedRequest>): unknown };
  }>;
}

/** Loads the SDK on demand (it is only needed on the click that leaves the site). */
export async function loadSdk(): Promise<AirwallexSdk> {
  return (await import('@airwallex/components-sdk')) as unknown as AirwallexSdk;
}

/** Sends the browser to Airwallex's hosted page. On success the page is left, so nothing is returned after it. */
export async function redirectToHostedPage(
  setup: CardSetup,
  ctx: HostedContext,
  m: HostedMessages,
  load: () => Promise<AirwallexSdk> = loadSdk,
): Promise<ApiResult<null>> {
  try {
    const sdk = await load();
    const { payments } = await sdk.init({ env: sdkEnv(ctx.env), enabledElements: ['payments'] });
    if (!payments) return { ok: false, problem: localProblem(m.sdk) };
    payments.redirectToCheckout(hostedRequest(setup, ctx));
    return { ok: true, data: null };
  } catch (e) {
    return { ok: false, problem: localProblem(m.sdk, e) };
  }
}

/** Fake Airwallex "hosted page": our dev route confirms the setup's intent with the chosen test card. */
export async function confirmFakeIntent(
  setup: CardSetup,
  last4: string,
  brand: string,
  m: HostedMessages,
  fetcher: typeof fetch = fetch,
): Promise<ApiResult<null>> {
  try {
    const res = await fetcher('/api/dev/fake-airwallex/cards', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ customerId: setup.customerId, intentId: setup.intentId, last4, brand }),
    });
    const body = (await res.json().catch(() => null)) as { consentId?: string } | null;
    return res.ok && body?.consentId
      ? { ok: true, data: null }
      : { ok: false, problem: localProblem(m.create, undefined, res.status) };
  } catch (e) {
    return { ok: false, problem: localProblem(m.create, e) };
  }
}

/** Coming back from Airwallex's hosted page: `/payment-methods?setup=<id>[&cancelled=1][&next=<path>]`. */
export interface HostedReturn {
  setupId: string;
  cancelled: boolean;
  next: string | null;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Reads the return URL. Only our own `setup` id counts; the `id` / `type` Airwallex appends are never trusted.
 * Null when there is no (plausible) setup in the query.
 */
export function hostedReturn(q: Record<string, string | string[] | undefined>): HostedReturn | null {
  const setupId = one(q.setup);
  if (!setupId || !/^[A-Za-z0-9-]{1,64}$/.test(setupId)) return null;
  return { setupId, cancelled: one(q.cancelled) === '1', next: safeNext(one(q.next)) };
}
