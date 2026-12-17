import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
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
  if (!features.card) notFound();
  const result = await zincCardGateway(viewer.session.accessToken, t('errors.load')).current();
  if (!result.ok) return <ProblemState problem={result.problem} />;
  return <CardView initial={result.data} env={airwallexEnv()} returning={hostedReturn(await searchParams)} />;
}
