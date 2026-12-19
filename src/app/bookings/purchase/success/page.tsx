import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { CheckCircle2, SearchX, ShoppingBasket, Ticket } from 'lucide-react';
import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';
import { requireViewer } from '@/lib/auth/viewer';
import { formatMoney } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { getLocale } from 'next-intl/server';
import { paymentFeatures } from '@/features/cards/gateway';
import { walletVisible } from '@/features/cards/model';
import { PassengerEcho } from '@/features/purchase/passenger-echo';
import { loadBookingDetail } from '@/features/trips/load';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.success');
  return { title: t('title') };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function PurchaseSuccessPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const viewer = await requireViewer('/bookings/purchase/success');
  const [t, tf, locale] = await Promise.all([
    getTranslations('bookings.success'),
    getTranslations('flow'),
    getLocale(),
  ]);
  const userId = one(sp.userId) || (viewer.user.principal.id ?? viewer.session.userId);
  const again = `/bookings/purchase?${new URLSearchParams({
    date: one(sp.date),
    time: one(sp.time),
    direction: one(sp.direction),
    userId,
  })}`;
  const bookings = `/bookings?${new URLSearchParams({ userId })}`;

  // anyone can open this URL: only claim a booking when zinc confirms it exists and is the viewer's own
  const bookingId = one(sp.booking);
  const found =
    bookingId === ''
      ? null
      : await loadBookingDetail(viewer.session.accessToken, bookingId, {
          isAdmin: viewer.isAdmin,
          userId: viewer.user.principal.id ?? viewer.session.userId,
        });
  const booking = found?.ok ? found.booking.booking : null;
  // only a booking that is still on its way to a ticket gets the "booked" page; a cancelled or refunded one does not
  const ACTIVE = ['Pending', 'Buying', 'Recovering', 'Completed'];
  const live = booking != null && ACTIVE.includes(booking.status ?? '');

  if (booking == null || !live) {
    return (
      <div
        className="page-enter mx-auto flex max-w-lg flex-col items-center gap-6 px-4 py-12 text-center md:py-20"
        data-testid="success-unverified"
      >
        <SearchX className="text-muted-foreground size-12" aria-hidden="true" />
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl leading-none font-extrabold md:text-4xl">
            {booking == null ? t('unverifiedTitle') : t('notActiveTitle')}
          </h1>
          <p className="text-muted-foreground">{booking == null ? t('unverifiedBody') : t('notActiveBody')}</p>
        </div>
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link href={bookings}>
            <Ticket />
            {t('viewBookings')}
          </Link>
        </Button>
      </div>
    );
  }

  // what was really booked decides the copy, not the link: a card booking is not charged yet (queue copy, no
  // balance); anything else is the wallet's
  const byCard = booking.paymentMethod === 'card';
  // the balance shown is the VIEWER's wallet, so it only makes sense on their own booking (an admin's assisted
  // purchase is paid from the customer's wallet, not theirs)
  const bookingOwner = booking.userId ?? (found?.ok ? found.booking.user?.id : undefined);
  const ownBooking = bookingOwner != null && bookingOwner === (viewer.user.principal.id ?? viewer.session.userId);
  const showBalance = !byCard && ownBooking && walletVisible(await paymentFeatures());

  return (
    <div className="page-enter mx-auto flex max-w-lg flex-col items-center gap-8 px-4 py-12 text-center md:py-20">
      <div className="relative w-44 md:w-52" data-big-seal>
        <Mascot mood="cheer" priority sizes="208px" />
        <span
          aria-hidden="true"
          className="stamp-in bg-success text-background border-ink shadow-pop absolute top-2 -right-8 flex size-16 items-center justify-center rounded-full border-2"
        >
          <CheckCircle2 className="size-8" />
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl leading-none font-extrabold md:text-5xl">{t('title')}</h1>
        <p className="text-muted-foreground" data-testid="success-message">
          {byCard ? t('queued') : t('message')}
        </p>
        {byCard ? (
          <p className="text-muted-foreground text-sm" data-testid="success-note">
            {t('queuedNote')}
          </p>
        ) : null}
        <PassengerEcho bookingId={bookingId} />
      </div>

      <ol className="surface flex w-full flex-col gap-3 p-5 text-left">
        <li className="font-display text-lg font-extrabold">{tf('whatNext')}</li>
        {(['next1', 'next2', 'next3'] as const).map((k, i) => (
          <li key={k} className="flex items-start gap-3 text-sm">
            <span className="bg-sun text-sun-foreground font-display flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold">
              {i + 1}
            </span>
            {tf(k)}
          </li>
        ))}
      </ol>

      {showBalance ? (
        <p className="tabular text-lg font-semibold" data-testid="success-balance">
          {t('balance', { amount: formatMoney(viewer.user.wallet?.usable ?? 0, locale as SupportedLocale) })}
        </p>
      ) : null}

      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" className="w-full sm:flex-1">
          <Link href={bookings}>
            <Ticket />
            {t('viewBookings')}
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="w-full sm:flex-1">
          <Link href={again}>
            <ShoppingBasket />
            {t('purchaseAnother')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
