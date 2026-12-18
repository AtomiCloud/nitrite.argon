import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { authMockEnabled } from '@/lib/env.server';

export const metadata: Metadata = { title: 'Card hosted hand-over (stub)', robots: { index: false, follow: false } };

/**
 * The manage-card page in HOSTED mode (env=demo) with a stub Airwallex SDK whose hand-over never leaves the page, so
 * the e2e suite can test the "redirected, but the browser never navigated" path (the real SDK needs the network).
 * Dev/e2e only, guarded like /ui-gallery: 404 unless AUTH_MOCK=1, and the stub is imported inside a
 * `NODE_ENV !== 'production'` branch that the production build removes as dead code.
 */
export default async function CardHostedStubPage() {
  if (process.env.NODE_ENV !== 'production' && authMockEnabled()) {
    const { HostedStub } = await import('./stub');
    return <HostedStub />;
  }
  notFound();
}
