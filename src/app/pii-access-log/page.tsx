import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { ProblemState } from '@/components/problem-state';
import { requireAdmin } from '@/lib/auth/viewer';
import type { SearchParams } from '@/lib/search-params';
import { parseAuditFilters, auditHref } from '@/features/pii/audit-query';
import { AuditView } from '@/features/pii/audit-view';
import { loadAudit } from '@/features/pii/load';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.pii.log');
  return { title: t('title') };
}

export default async function PiiAccessLogPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseAuditFilters(await searchParams);
  // admin only (404 for everyone else, like the other admin pages)
  const viewer = await requireAdmin(auditHref(filters));
  const t = await getTranslations('adminOps.pii.log');
  const data = await loadAudit(viewer.session.accessToken, filters);

  return (
    <PageContainer wide>
      <PageHeader title={t('title')} description={t('description')} />
      {data.ok ? <AuditView page={data.data} filters={filters} /> : <ProblemState problem={data.problem} />}
    </PageContainer>
  );
}
