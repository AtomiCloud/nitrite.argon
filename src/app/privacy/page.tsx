import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LegalPage } from '@/features/account/legal/legal-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('legal.privacy');
  return { title: t('heading') };
}

/** Public, even for a signed-in user who has not registered yet (argon's allow-list). */
export default function PrivacyPage() {
  return <LegalPage doc="privacy" updated={['effectiveDate', 'lastUpdated']} />;
}
