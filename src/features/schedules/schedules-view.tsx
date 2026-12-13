'use client';
import { parseDate } from '@internationalized/date';
import { RotateCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/use-format';
import { demandBucketOf, DAYS, leadBucketOf } from '@/lib/stats/buckets';
import { calendarDateForDisplay, departureInstant, parseZincDate, toZincDate } from '@/lib/time/singapore';
import { cn } from '@/lib/utils';
import { OddsStat, useAdminStats } from './admin-odds';
import type { SchedulesData } from './load';
import { purchaseHref, schedulesHref, type Direction } from './query';
import { ReleaseNotice } from './release-badge';
import { SlotCard } from './slot-card';
import { RoutePicker } from './route-picker';

type Loaded = Extract<SchedulesData, { ok: true }>;

export function SchedulesView({
  data,
  today,
  userId,
  isAdmin,
}: {
  data: Loaded;
  /** SGT today as yyyy-MM-dd (server clock) */
  today: string;
  userId: string;
  isAdmin: boolean;
}) {
  const t = useTranslations('schedules');
  const tf = useTranslations('flow');
  const ta = useTranslations('actions');
  const f = useFormat();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // The picker reflects a choice instantly; the list stays the LOADED data
  // until the new page arrives, and Buy links are built from the loaded
  // date/direction only (argon fix: never pair an old time with a new direction).
  const [view, setView] = useOptimistic({ date: data.date, direction: data.direction });
  const stats = useAdminStats(isAdmin);

  const navigate = (date: string, direction: Direction) =>
    startTransition(() => {
      setView({ date, direction });
      router.push(schedulesHref(date, direction), { scroll: false });
    });

  const loadedDate = parseZincDate(data.date);
  const dateLabel = f.calendarDate(calendarDateForDisplay(loadedDate), { dateStyle: 'medium' });
  const day = DAYS[(calendarDateForDisplay(loadedDate).getDay() + 6) % 7];

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-[image:var(--hero)] text-white">
        <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-6 pb-8 md:pt-10">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{t('pageTitle')}</h1>
          <div className="text-foreground">
            <RoutePicker
              today={parseDate(today)}
              date={parseZincDate(view.date)}
              direction={view.direction}
              onChange={(d, dir) => navigate(toZincDate(d), dir)}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
        {data.slotPricingFailed ? (
          <div
            role="alert"
            className="border-destructive/40 bg-danger-soft text-danger-soft-foreground flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm">{t('pricingUnavailable')}</p>
            <Button variant="outline" className="h-11 shrink-0" onClick={() => startTransition(() => router.refresh())}>
              <RotateCw />
              {ta('retry')}
            </Button>
          </div>
        ) : null}
        {data.release?.directionAwaiting ? <ReleaseNotice /> : null}

        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">{tf('chooseDeparture')}</h2>
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {tf('departures', { count: data.slots.length })}
            <span className="hidden sm:inline"> · {tf('liveprices')}</span>
          </p>
        </div>

        {data.slots.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed p-10 text-center">
            <p className="font-medium">{t('noSchedulesFound')}</p>
            <p className="text-muted-foreground text-sm">{tf('pickDate')}</p>
          </div>
        ) : (
          <ul
            className={cn('flex flex-col gap-3 transition-opacity', pending && 'pointer-events-none opacity-50')}
            aria-busy={pending}
          >
            {data.slots.map(slot => (
              <SlotCard
                key={slot.time}
                slot={slot}
                dateLabel={dateLabel}
                buyHref={purchaseHref(data.date, data.direction, slot.time, userId)}
                odds={
                  isAdmin && stats != null ? (
                    <OddsStat
                      stats={stats}
                      ctx={{
                        dayOfWeek: day,
                        time: slot.time,
                        direction: data.direction,
                        // the TOTAL: historical demand buckets measured total demand
                        demandBucket: demandBucketOf(slot.count.total),
                        leadBucket: leadBucketOf(
                          (departureInstant(loadedDate, slot.time).getTime() - data.loadedAt) / 3_600_000,
                        ),
                      }}
                    />
                  ) : null
                }
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
