import type { Metadata } from 'next';
import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageContainer } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { ProblemState } from '@/components/problem-state';
import { Button } from '@/components/ui/button';
import { requireViewer } from '@/lib/auth/viewer';
import { BookingDetail } from '@/features/trips/booking-detail';
import { paymentFeatures } from '@/features/cards/gateway';
import { loadBookingDetail } from '@/features/trips/load';
import { loadViewerCard } from '@/features/trips/viewer-card';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.detail');
  return { title: t('title') };
}

export default async function BookingPage({ params }: { params: Promise<{ booking_id: string }> }) {
  const { booking_id } = await params;
  const viewer = await requireViewer(`/bookings/${encodeURIComponent(booking_id)}`);
  const userId = viewer.user.principal.id ?? viewer.session.userId;
  const [t, ts] = await Promise.all([getTranslations('bookings.detail'), getTranslations('system')]);
  const [data, features] = await Promise.all([
    loadBookingDetail(viewer.session.accessToken, booking_id, { isAdmin: viewer.isAdmin, userId }),
    paymentFeatures(),
  ]);
  const backHref = viewer.isAdmin ? '/bookings' : `/bookings?${new URLSearchParams({ userId })}`;

  if (!data.ok) {
    // a booking that does not exist (or is not yours: zinc scopes by userId) reads as "not found"
    if (data.problem.status === 404 || data.problem.status === 403) {
      return (
        <PageContainer className="max-w-3xl">
          <EmptyState
            mood="worried"
            icon={SearchX}
            title={t('notFound')}
            titleAs="h1"
            body={ts('notFoundBody')}
            action={
              <Button asChild variant="outline">
                <Link href={backHref}>{(await getTranslations('trips.detail'))('back')}</Link>
              </Button>
            }
          />
        </PageContainer>
      );
    }
    return <ProblemState problem={data.problem} />;
  }

  const card = await loadViewerCard(viewer.session.accessToken, viewer.isAdmin, [data.booking.booking]);

  return (
    <PageContainer className="max-w-3xl">
      <BookingDetail
        data={data.booking}
        awaitingRelease={data.awaitingRelease}
        actor={{ isAdmin: viewer.isAdmin, userId, card }}
        walletPurchase={features.walletPurchase}
        now={data.loadedAt}
        backHref={backHref}
      />
    </PageContainer>
  );
}
