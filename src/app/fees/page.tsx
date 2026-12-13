import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth/viewer';
import { loadFees } from '@/features/admin-ops/fees/load';
import { FeesView } from '@/features/admin-ops/fees/fees-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.fees');
  return { title: t('pageTitle') };
}

export default async function FeesPage() {
  const viewer = await requireAdmin('/fees');
  const data = await loadFees(viewer.session.accessToken);
  return <FeesView data={data} />;
}
