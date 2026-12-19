'use client';
import { parseDate } from '@internationalized/date';
import { RotateCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { Wave } from '@/components/brand/wave';
import { EmptyState } from '@/components/data/empty-state';
import { RowList } from '@/components/data/row-list';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/use-format';
import { demandBucketOf, DAYS, leadBucketOf } from '@/lib/stats/buckets';
import { calendarDateForDisplay, departureInstant, parseZincDate, toZincDate } from '@/lib/time/singapore';
import { cn } from '@/lib/utils';
import { OddsStat, useAdminStats } from './admin-odds';
import type { SchedulesData } from './load';
import { purchaseHref, schedulesHref, type Direction } from './query';
import { ReleaseNotice } from './release-badge';
import { SLOT_COLS, SlotCard, SlotListHead } from './slot-card';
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
  const tb = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [retrying, startRetry] = useTransition();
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
      <section className="bg-block text-block-foreground relative mb-8 md:mb-12">
        <div className="page-enter mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-7 pb-6 md:pt-12">
          <h1 className="text-4xl leading-none font-extrabold md:text-6xl">{t('pageTitle')}</h1>
          <div className="text-foreground">
            <RoutePicker
              today={parseDate(today)}
              date={parseZincDate(view.date)}
              direction={view.direction}
              onChange={(d, dir) => navigate(toZincDate(d), dir)}
            />
          </div>
        </div>
        <Wave fill="var(--block)" flip />
      </section>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
        {data.slotPricingFailed ? (
          <div
            role="alert"
            className="bg-danger-soft text-danger-soft-foreground flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm">{t('pricingUnavailable')}</p>
            <Button
              variant="outline"
              className="h-11 shrink-0"
              loading={retrying}
              loadingLabel={tb('retrying')}
              onClick={() => startRetry(() => router.refresh())}
            >
              <RotateCw />
              {ta('retry')}
            </Button>
          </div>
        ) : null}
        {data.release?.directionAwaiting ? <ReleaseNotice /> : null}

        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-extrabold">{tf('chooseDeparture')}</h2>
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {pending ? (
              // The old rows are inert, so assistive technology does not get their aria-busy: this line says the
              // list is loading, and says the new count when it lands (even when both lists have as many)
              tb('loading')
            ) : (
              <>
                {tf('departures', { count: data.slots.length })}
                <span className="hidden sm:inline"> · {tf('liveprices')}</span>
              </>
            )}
          </p>
        </div>

        {data.slots.length === 0 ? (
          // the empty state is the page's first screen on a phone (late in the day, every day): its mascot loads with
          // the page
          <EmptyState title={t('noSchedulesFound')} body={tf('pickDate')} mood="sleepy" priority />
        ) : (
          <RowList
            cols={SLOT_COLS}
            head={<SlotListHead />}
            label={tf('chooseDeparture')}
            busy={pending}
            // the rows are still the previous choice: nothing in them can be used until the new list lands, by
            // pointer (pointer-events-none) or by keyboard (inert: Tab skips the old Buy links)
            inert={pending}
            className={cn(pending && 'pointer-events-none')}
          >
            {data.slots.map((slot, index) => (
              <SlotCard
                key={slot.time}
                index={index}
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
          </RowList>
        )}
      </div>
    </div>
  );
}
