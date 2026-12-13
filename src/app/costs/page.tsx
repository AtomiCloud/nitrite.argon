import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ProblemState } from '@/components/problem-state';
import { requireAdmin } from '@/lib/auth/viewer';
import { CostsView } from '@/features/admin-ops/costs/costs-view';
import { loadCosts } from '@/features/admin-ops/costs/load';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.costs');
  return { title: t('pageTitle') };
}

export default async function CostsPage() {
  const viewer = await requireAdmin('/costs');
  const data = await loadCosts(viewer.session.accessToken);
  if (!data.ok) return <ProblemState problem={data.problem} />;
  return (
    <CostsView
      costs={data.costs}
      policies={data.policies}
      priority={data.priority}
      timesJToW={data.timesJToW}
      timesWToJ={data.timesWToJ}
    />
  );
}
