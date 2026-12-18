import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { GenericLoading } from '@/components/data/generic-loading';
import { ProblemState } from '@/components/problem-state';
import { CardView } from '@/features/cards/card-view';
import { paymentFeatures, zincCardGateway } from '@/features/cards/gateway';
import { hostedReturn } from '@/features/cards/hosted';
import { requireViewer } from '@/lib/auth/viewer';
import { airwallexEnv } from '@/lib/env.server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('cards');
  return { title: t('pageTitle') };
}

/** Manage the saved card (CARD-V1 6.2). 404 while zinc has the card feature off. */
export default async function PaymentMethodsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireViewer('/payment-methods');
  const [features, t] = await Promise.all([paymentFeatures(), getTranslations('cards')]);
  // the feature check stays OUTSIDE the Suspense boundary: a disabled card feature must still answer HTTP 404
  if (!features.card) notFound();
  const returning = hostedReturn(await searchParams);
  return (
    <Suspense fallback={<GenericLoading className="max-w-2xl pb-24 md:pb-10" />}>
      <SavedCard accessToken={viewer.session.accessToken} errorText={t('errors.load')} returning={returning} />
    </Suspense>
  );
}

/** The saved-card request lives inside the boundary, so a slow zinc paints the seal instead of a stale page. */
async function SavedCard({
  accessToken,
  errorText,
  returning,
}: {
  accessToken: string;
  errorText: string;
  returning: ReturnType<typeof hostedReturn>;
}) {
  const result = await zincCardGateway(accessToken, errorText).current();
  if (!result.ok) return <ProblemState problem={result.problem} />;
  return <CardView initial={result.data} env={airwallexEnv()} returning={returning} />;
}
