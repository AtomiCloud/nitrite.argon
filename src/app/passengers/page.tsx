import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { ProblemState } from '@/components/problem-state';
import { requireViewer } from '@/lib/auth/viewer';
import { one, type SearchParams } from '@/lib/search-params';
import { loadPassengers } from '@/features/trips/load';
import { PassengerFormDialog } from '@/features/trips/passenger-form-dialog';
import { passengersHref } from '@/features/trips/passengers-query';
import { PassengersView } from '@/features/trips/passengers-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('passengers.list');
  return { title: t('pageTitle') };
}

export default async function PassengersPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const requested = { userId: one(sp.userId) ?? '', search: one(sp.search) ?? '' };
  const viewer = await requireViewer(passengersHref(requested));
  const userId = viewer.user.principal.id ?? viewer.session.userId;
  // Non-admins only see their own passengers; admins may filter by any user id.
  // Staff cannot search another user's passengers by name (masked for them; zinc answers 400): search by user id.
  const masked = viewer.isAdmin && requested.userId !== userId;
  const filters = viewer.isAdmin ? { ...requested, search: masked ? '' : requested.search } : { ...requested, userId };
  if (passengersHref(filters) !== passengersHref(requested)) redirect(passengersHref(filters));
  const t = await getTranslations('passengers.list');
  const data = await loadPassengers(viewer.session.accessToken, filters);

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader
        title={t('pageTitle')}
        actions={
          data.ok ? (
            <PassengerFormDialog userId={filters.userId || userId} triggerClassName="w-full sm:w-auto" />
          ) : undefined
        }
      />
      {data.ok ? (
        <PassengersView passengers={data.passengers} filters={filters} actor={{ isAdmin: viewer.isAdmin, userId }} />
      ) : (
        <ProblemState problem={data.problem} />
      )}
    </PageContainer>
  );
}
