import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { ProblemState } from '@/components/problem-state';
import { requireViewer } from '@/lib/auth/viewer';
import { type SearchParams } from '@/lib/search-params';
import { BookingsView } from '@/features/trips/bookings-view';
import { bookingsHref, parseFilters, withoutMaskedSearch } from '@/features/trips/list-query';
import { loadBookingList } from '@/features/trips/load';
import { loadViewerCard } from '@/features/trips/viewer-card';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.list');
  return { title: t('title') };
}

export default async function BookingsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const parsed = parseFilters(sp);
  const viewer = await requireViewer(bookingsHref(parsed));
  const userId = viewer.user.principal.id ?? viewer.session.userId;
  // Non-admins only ever see their own trips (the nav adds ?userId=<own id>; zinc enforces it too).
  // Staff cannot search or sort by the masked name/passport of someone else's bookings (zinc answers 400).
  const masked = viewer.isAdmin && parsed.userId !== userId;
  const filters = viewer.isAdmin ? (masked ? withoutMaskedSearch(parsed) : parsed) : { ...parsed, userId };
  // anything the sanitising changed (another user's id, a removed name/passport search or sort) replaces the URL
  if (bookingsHref(filters) !== bookingsHref(parsed)) redirect(bookingsHref(filters));

  const t = await getTranslations('trips.list');
  const data = await loadBookingList(viewer.session.accessToken, filters);

  const card = data.ok ? await loadViewerCard(viewer.session.accessToken, viewer.isAdmin, data.bookings) : null;

  return (
    <PageContainer>
      <PageHeader
        title={(await getTranslations('bookings.list'))('title')}
        description={viewer.isAdmin ? t('subtitleAdmin') : t('subtitle')}
      />
      {data.ok ? (
        <BookingsView
          filters={filters}
          data={data}
          actor={{ isAdmin: viewer.isAdmin, userId, card }}
          now={data.loadedAt}
        />
      ) : (
        <ProblemState problem={data.problem} />
      )}
    </PageContainer>
  );
}
