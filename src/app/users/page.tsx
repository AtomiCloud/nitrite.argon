import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { ProblemState } from '@/components/problem-state';
import { requireAdmin } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { loadUsers } from '@/features/admin-ops/users/load';
import { filtersToQuery, type UserFilters } from '@/features/admin-ops/users/query';
import { UsersView } from '@/features/admin-ops/users/users-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.users');
  return { title: t('title') };
}

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters: UserFilters = {
    username: one(sp.username) ?? '',
    userId: one(sp.userId) ?? '',
    // staff cannot search users by email: it is masked for them (zinc answers 400); search by username or user id
    email: '',
  };
  // an old link that still carries the email search is replaced by the same page without it
  if (one(sp.email)) redirect(`/users${filtersToQuery(filters)}`);
  // admin only (404 for everyone else, argon's guardAdmin)
  const viewer = await requireAdmin(`/users${filtersToQuery(filters)}`);
  const ta = await getTranslations('adminOps.users');
  const data = await loadUsers(viewer.session.accessToken, filters);

  return (
    <PageContainer>
      <PageHeader title={ta('title')} description={ta('subtitle')} />
      {data.ok ? (
        <UsersView users={data.data} filters={filters} viewerId={viewer.user.principal.id ?? viewer.session.userId} />
      ) : (
        <ProblemState problem={data.problem} />
      )}
    </PageContainer>
  );
}
