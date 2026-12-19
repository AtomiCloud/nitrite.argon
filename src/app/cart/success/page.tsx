import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, SearchX, ShoppingBasket, Ticket } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';
import { brand } from '@/lib/brand';
import { requireViewer } from '@/lib/auth/viewer';
import { formatCalendarDate, formatClockTime } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { fromZincDateString } from '@/features/purchase/schema';
import { loadBookingDetail } from '@/features/trips/load';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('cart.success');
  return { title: t('title') };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** a booking still on its way to a ticket gets the "booked" page; a cancelled or refunded one does not */
const ACTIVE = ['Pending', 'Buying', 'Recovering', 'Completed'];

/** What the whole-cart payment booked: every booking read back from zinc (anyone can open this URL). */
export default async function CartSuccessPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const viewer = await requireViewer('/cart/success');
  const [t, tf, locale] = await Promise.all([
    getTranslations('cart.success'),
    getTranslations('flow'),
    getLocale() as Promise<SupportedLocale>,
  ]);
  const userId = viewer.user.principal.id ?? viewer.session.userId;
  const bookings = `/bookings?${new URLSearchParams({ userId })}`;
  const ids = [
    ...new Set(
      one(sp.ids)
        .split(',')
        .filter(id => ID.test(id)),
    ),
  ].slice(0, 10);
  const found = await Promise.all(
    ids.map(id => loadBookingDetail(viewer.session.accessToken, id, { isAdmin: viewer.isAdmin, userId })),
  );
  const booked = found.flatMap(r =>
    r.ok && ACTIVE.includes(r.booking.booking.status ?? '') ? [r.booking.booking] : [],
  );

  if (booked.length === 0) {
    return (
      <div
        className="page-enter mx-auto flex max-w-lg flex-col items-center gap-6 px-4 py-12 text-center md:py-20"
        data-testid="cart-success-unverified"
      >
        <SearchX className="text-muted-foreground size-12" aria-hidden="true" />
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl leading-none font-extrabold md:text-4xl">{t('unverifiedTitle')}</h1>
          <p className="text-muted-foreground">{t('unverifiedBody')}</p>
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
        <p className="text-muted-foreground" data-testid="cart-success-message">
          {one(sp.method) === 'paynow'
            ? t('messagePayNow', { count: booked.length })
            : t('message', { count: booked.length })}
        </p>
      </div>

      <section className="surface flex w-full flex-col gap-3 p-5 text-left" aria-labelledby="cart-success-list">
        <h2 id="cart-success-list" className="font-display text-lg font-extrabold">
          {t('listTitle')}
        </h2>
        <ul className="flex flex-col gap-2" data-testid="cart-success-list">
          {booked.map(b => {
            const date = fromZincDateString(b.date);
            const from = b.direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb;
            const to = b.direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands;
            return (
              <li key={b.id} className="bg-muted rounded-xl p-3 text-sm" data-testid="cart-success-item">
                <Link href={`/bookings/${b.id}`} className="block font-semibold underline-offset-4 hover:underline">
                  {date ? formatCalendarDate(date, locale, { dateStyle: 'medium' }) : b.date}
                  {b.time ? ` · ${formatClockTime(b.time, locale, { hourCycle: 'h12' })}` : ''}
                </Link>
                <span className="block">
                  {from} <span aria-hidden="true">→</span>
                  <span className="sr-only">{tf('to')}</span> {to}
                </span>
                <span className="text-muted-foreground block break-words">{b.passenger.fullName}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" className="w-full sm:flex-1">
          <Link href={bookings}>
            <Ticket />
            {t('viewBookings')}
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="w-full sm:flex-1">
          <Link href="/schedules">
            <ShoppingBasket />
            {t('another')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
