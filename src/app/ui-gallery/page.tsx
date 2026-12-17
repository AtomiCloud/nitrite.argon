import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { authMockEnabled } from '@/lib/env.server';

export const metadata: Metadata = { title: 'UI gallery', robots: { index: false, follow: false } };

/**
 * Every UI primitive in every state on one page, for design review and before/after screenshots.
 * Dev/e2e only. Two guards: at runtime it 404s unless AUTH_MOCK=1, and the gallery module is imported inside a
 * `NODE_ENV !== 'production'` branch, which the production build removes as dead code, so no client chunk of the
 * gallery is emitted (checked by `rg KTM-2048-7731 .next` after a build; see the PR notes).
 */
export default async function UiGalleryPage() {
  if (process.env.NODE_ENV !== 'production' && authMockEnabled()) {
    const { Gallery } = await import('./gallery');
    return <Gallery />;
  }
  notFound();
}
