import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { GenericLoading } from '@/components/data/generic-loading';
import { ProblemState } from '@/components/problem-state';
import { CardUpdated } from '@/features/cards/card-updated';
import { paymentFeatures, zincCardGateway } from '@/features/cards/gateway';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('cards.landing');
  // the link carries a one-time token: never indexed, never leaked through a Referer header
  return { title: t('pageTitle'), robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Where the declined-card email's "I have updated my card" button lands (`/card/updated?t=<token>`).
 * Opening the link only PREVIEWS the card (mail scanners open links); reactivation happens when the
 * customer presses the button, so nothing changes on GET. Works signed out: the token is the credential.
 */
export default async function CardUpdatedPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const raw = sp.t;
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? '';
  const [features, t] = await Promise.all([paymentFeatures(), getTranslations('cards')]);
  // the feature check stays OUTSIDE the Suspense boundary: a disabled card feature must still answer HTTP 404
  if (!features.card) notFound();
  if (token === '') return <CardUpdated token={null} preview={null} />;
  return (
    <Suspense fallback={<GenericLoading className="max-w-xl pb-24 md:pb-10" />}>
      <TokenPreview token={token} errorText={t('landing.errors.preview')} />
    </Suspense>
  );
}

/** The token preview request lives inside the boundary, so a slow zinc paints the seal instead of a stale page. */
async function TokenPreview({ token, errorText }: { token: string; errorText: string }) {
  const result = await zincCardGateway(null, errorText).preview(token);
  if (!result.ok) return <ProblemState problem={result.problem} />;
  return <CardUpdated token={token} preview={result.data} />;
}
