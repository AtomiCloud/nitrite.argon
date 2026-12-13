import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { ProblemState } from '@/components/problem-state';
import { requireAdmin } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { loadUsers } from '@/features/admin-ops/users/load';
import { filtersToQuery, type UserFilters } from '@/features/admin-ops/users/query';
import { UsersView } from '@/features/admin-ops/users/users-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.users');
  return { title: t('userHeading') };
}

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters: UserFilters = {
    username: one(sp.username) ?? '',
    userId: one(sp.userId) ?? '',
    email: one(sp.email) ?? '',
  };
  // admin only (404 for everyone else, argon's guardAdmin)
  const viewer = await requireAdmin(`/users${filtersToQuery(filters)}`);
  const t = await getTranslations('admin.users');
  const ta = await getTranslations('adminOps.users');
  const data = await loadUsers(viewer.session.accessToken, filters);

  return (
    <PageContainer wide>
      <PageHeader title={t('userHeading')} description={ta('subtitle')} />
      {data.ok ? <UsersView users={data.data} filters={filters} /> : <ProblemState problem={data.problem} />}
    </PageContainer>
  );
}
