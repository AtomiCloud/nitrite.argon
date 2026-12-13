import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getViewer } from '@/lib/auth/viewer';
import { LegalPage } from '@/features/account/legal/legal-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('legal.policy');
  return { title: t('heading') };
}

/**
 * argon only allow-listed /terms and /privacy for a signed-in user without a
 * zinc account; the refund policy sent them to /register. Anonymous visitors
 * (and zinc outages) still read it: it is static copy.
 */
export default async function PolicyPage() {
  const v = await getViewer();
  if (v.status === 'unregistered') redirect('/register');
  return <LegalPage doc="policy" />;
}
