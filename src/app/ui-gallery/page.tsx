import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { authMockEnabled } from '@/lib/env.server';
import { Gallery } from './gallery';

export const metadata: Metadata = { title: 'UI gallery', robots: { index: false, follow: false } };

/**
 * Every UI primitive in every state on one page, for design review and before/after screenshots.
 * Dev/e2e only: it 404s unless AUTH_MOCK=1 (never in a production bundle, see authMockEnabled).
 */
export default function UiGalleryPage() {
  if (!authMockEnabled()) notFound();
  return <Gallery />;
}
