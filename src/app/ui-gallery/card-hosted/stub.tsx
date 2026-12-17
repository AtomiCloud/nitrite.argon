'use client';
import { CardView } from '@/features/cards/card-view';
import type { AirwallexSdk } from '@/features/cards/hosted';

declare global {
  interface Window {
    /** every `redirectToCheckout` request the stub SDK was handed (e2e reads it) */
    __hostedRequests?: unknown[];
  }
}

/** An SDK whose `redirectToCheckout` returns without navigating: the hand-over that never leaves. */
const stubSdk = async (): Promise<AirwallexSdk> => ({
  init: async () => ({
    payments: {
      redirectToCheckout(request) {
        (window.__hostedRequests ??= []).push(request);
      },
    },
  }),
});

export function HostedStub() {
  return <CardView initial={null} env="demo" loadSdk={stubSdk} />;
}
