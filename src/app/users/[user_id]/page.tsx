import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageContainer } from '@/components/data/page-header';
import { ProblemState } from '@/components/problem-state';
import { requireAdmin } from '@/lib/auth/viewer';
import { loadUser } from '@/features/admin-ops/users/load';
import { UserDetail } from '@/features/admin-ops/users/user-detail';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.users');
  return { title: t('userHeading') };
}

export default async function UserPage({ params }: { params: Promise<{ user_id: string }> }) {
  const { user_id: userId } = await params;
  // argon had NO server guard here: only admins may read another user's detail.
  const viewer = await requireAdmin(`/users/${encodeURIComponent(userId)}`);
  const data = await loadUser(viewer.session.accessToken, userId);
  if (!data.ok && data.problem.status === 404) notFound();

  return (
    <PageContainer>
      {data.ok ? (
        <UserDetail user={data.data} viewerId={viewer.user.principal.id ?? viewer.session.userId} />
      ) : (
        <ProblemState problem={data.problem} />
      )}
    </PageContainer>
  );
}
