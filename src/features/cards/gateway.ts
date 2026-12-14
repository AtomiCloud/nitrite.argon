import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import {
  mapped,
  NO_FEATURES,
  toPaymentFeatures,
  toReactivationPreview,
  toSavedCard,
  type WireCard,
  type WireFeatures,
  type WirePreview,
} from './mappers';
import type { PaymentFeatures, ReactivationPreview, SavedCard } from './model';

/**
 * Server-side card reads. zinc's Card and Payment/features routes are not in the generated client yet,
 * so the adapter calls them through the client's own `request` (same auth, same Problem handling).
 */
type CardServerClient = Pick<Api<unknown>, 'request'>;

export interface CardGateway {
  features(): Promise<PaymentFeatures>;
  /** The current card; `null` when the user has none (zinc answers 404). */
  current(): Promise<ApiResult<SavedCard | null>>;
  /** Read-only look at the card behind an emailed reactivation token. Changes nothing. */
  preview(token: string): Promise<ApiResult<ReactivationPreview>>;
}

export function zincCardGatewayFor(client: CardServerClient, failure: string): CardGateway {
  return {
    async features() {
      const r = await callApi(
        () => client.request<WireFeatures>({ path: '/api/v1/Payment/features', method: 'GET', format: 'json' }),
        failure,
      );
      // zinc unreachable or unhappy: show nothing payment-related rather than a half-working wallet
      return r.ok ? toPaymentFeatures(r.data) : NO_FEATURES;
    },
    preview: token =>
      mapped(
        callApi(
          () =>
            client.request<WirePreview>({
              path: '/api/v1/Card/reactivate/preview',
              method: 'GET',
              query: { token },
              format: 'json',
            }),
          failure,
        ),
        toReactivationPreview,
      ),
    async current() {
      const r = await mapped(
        callApi(
          () => client.request<WireCard>({ path: '/api/v1/Card', method: 'GET', secure: true, format: 'json' }),
          failure,
        ),
        toSavedCard,
      );
      if (!r.ok && r.problem.status === 404) return { ok: true, data: null };
      return r;
    },
  };
}

export function zincCardGateway(token: string | null, failure: string): CardGateway {
  return zincCardGatewayFor(zincApi(token), failure);
}

/** Flags for this request (layout, nav and page guards share one fetch). Anonymous, nothing secret. */
export const paymentFeatures = cache(async (): Promise<PaymentFeatures> => {
  return zincCardGateway(null, 'Payment features unavailable').features();
});

/** 404 for a customer page whose payment feature zinc has switched off (admins keep their screens). */
export async function requireFeature(
  viewer: { isAdmin: boolean },
  enabled: (f: PaymentFeatures) => boolean,
): Promise<PaymentFeatures> {
  const features = await paymentFeatures();
  if (!viewer.isAdmin && !enabled(features)) notFound();
  return features;
}
