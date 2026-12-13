import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { CheckCircle2, ShoppingBasket, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { requireViewer } from '@/lib/auth/viewer';
import { formatMoney } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { getLocale } from 'next-intl/server';
import { PassengerEcho } from '@/features/purchase/passenger-echo';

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

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-8 px-4 py-12 text-center md:py-20">
      <span className="animate-in bg-success-soft text-success zoom-in-50 flex size-20 items-center justify-center rounded-full duration-500">
        <CheckCircle2 className="size-10" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground">{t('message')}</p>
        <PassengerEcho bookingId={one(sp.booking)} />
      </div>

      <ol className="bg-card flex w-full flex-col gap-3 rounded-2xl border p-5 text-left shadow-xs">
        <li className="text-sm font-semibold">{tf('whatNext')}</li>
        {(['next1', 'next2', 'next3'] as const).map((k, i) => (
          <li key={k} className="flex items-start gap-3 text-sm">
            <span className="bg-secondary flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
              {i + 1}
            </span>
            {tf(k)}
          </li>
        ))}
      </ol>

      <p className="tabular text-lg">
        {t('balance', { amount: formatMoney(viewer.user.wallet?.usable ?? 0, locale as SupportedLocale) })}
      </p>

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
