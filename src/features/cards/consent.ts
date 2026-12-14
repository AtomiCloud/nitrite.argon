import { localProblem, type ApiResult } from '@/lib/api/problem';
import type { AirwallexEnv } from '@/lib/env.shared';
import type { CardSetup } from './model';

/**
 * Turning a card the customer typed into an Airwallex consent id. Two sources:
 * the real Airwallex card element (demo/prod, 3DS forced), and the local fake
 * (env=fake: a test form calls our dev route, which asks the fake Airwallex for a VERIFIED consent).
 */

export interface ConsentMessages {
  sdk: string;
  create: string;
}

export interface CardEntry {
  /** Create the consent for this setup; resolves with the Airwallex payment consent id. */
  createConsent(setup: CardSetup): Promise<ApiResult<string>>;
  destroy(): void;
}

/** The slice of the Airwallex card element we use; also what tests fake. */
export interface AirwallexCardElement {
  mount(target: string | HTMLElement): unknown;
  unmount(): void;
  destroy?(): void;
  createPaymentConsent(data: {
    client_secret: string;
    customer_id?: string;
    currency?: string;
    next_triggered_by?: 'merchant' | 'customer';
    merchant_trigger_reason?: 'scheduled' | 'unscheduled';
    three_ds_action?: 'SKIP_3DS' | 'FORCE_3DS';
    metadata?: Record<string, unknown>;
  }): Promise<{ payment_consent_id: string }>;
}

export interface AirwallexSdk {
  init(options: { env: 'demo' | 'prod' }): unknown;
  createElement(type: 'card'): AirwallexCardElement | null;
}

/** The consent request the card element must make: merchant-triggered, 3DS forced, tagged with our setup_ref. */
export function consentRequest(setup: CardSetup) {
  return {
    client_secret: setup.clientSecret,
    customer_id: setup.customerId,
    currency: setup.currency,
    next_triggered_by: 'merchant' as const,
    merchant_trigger_reason: 'unscheduled' as const,
    three_ds_action: 'FORCE_3DS' as const,
    metadata: { setup_ref: setup.setupRef },
  };
}

export function airwallexEntry(
  sdk: AirwallexSdk,
  env: Exclude<AirwallexEnv, 'fake'>,
  target: string | HTMLElement,
  m: ConsentMessages,
): ApiResult<CardEntry> {
  sdk.init({ env });
  const element = sdk.createElement('card');
  if (!element) return { ok: false, problem: localProblem(m.sdk) };
  element.mount(target);
  return {
    ok: true,
    data: {
      async createConsent(setup) {
        try {
          const r = await element.createPaymentConsent(consentRequest(setup));
          const id = r?.payment_consent_id;
          return id ? { ok: true, data: id } : { ok: false, problem: localProblem(m.create) };
        } catch (e) {
          // the SDK rejects with its own error object (declined, 3DS failed, invalid card)
          const detail = typeof e === 'object' && e !== null && 'message' in e ? String(e.message) : undefined;
          return { ok: false, problem: localProblem(detail || m.create) };
        }
      },
      destroy() {
        try {
          element.unmount();
          element.destroy?.();
        } catch {
          // already gone
        }
      },
    },
  };
}

export const FAKE_CARDS = ['4242', '0002', '9995', '3220', '0119', '0341'] as const;

/** Fake Airwallex "browser": no SDK; our dev route makes the VERIFIED consent. */
export function fakeEntry(last4: string, brand: string, m: ConsentMessages, fetcher: typeof fetch = fetch): CardEntry {
  return {
    async createConsent(setup) {
      try {
        const res = await fetcher('/api/dev/fake-airwallex/cards', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ customerId: setup.customerId, setupRef: setup.setupRef, last4, brand }),
        });
        const body = (await res.json().catch(() => null)) as { consentId?: string } | null;
        return res.ok && body?.consentId
          ? { ok: true, data: body.consentId }
          : { ok: false, problem: localProblem(m.create, undefined, res.status) };
      } catch (e) {
        return { ok: false, problem: localProblem(m.create, e) };
      }
    },
    destroy() {},
  };
}
