import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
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
  if (!features.card) notFound();
  if (token === '') return <CardUpdated token={null} preview={null} />;
  const result = await zincCardGateway(null, t('landing.errors.preview')).preview(token);
  if (!result.ok) return <ProblemState problem={result.problem} />;
  return <CardUpdated token={token} preview={result.data} />;
}
