'use client';
import { CalendarDate } from '@internationalized/date';
import { ArrowDownUp, ArrowRight, CalendarDays, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFormat } from '@/hooks/use-format';
import { brand } from '@/lib/brand';
import { calendarDateForDisplay } from '@/lib/time/singapore';
import { cn } from '@/lib/utils';
import { nextTravelDate } from './date-picker';
import { stripDays } from './date-strip';
import type { Direction } from './query';

/**
 * Route + date selection (Mobbin refs: Trainline route header with swap,
 * Klook / American Airlines horizontal date strip). The date button + month calendar work like
 * BunnyBooker's: the button spells out the chosen day, the calendar starts on its month, past
 * days and past months are closed, and clicking the chosen day again keeps it.
 */
export function RoutePicker({
  today,
  date,
  direction,
  onChange,
}: {
  today: CalendarDate;
  date: CalendarDate;
  direction: Direction;
  onChange: (date: CalendarDate, direction: Direction) => void;
}) {
  const t = useTranslations('flow');
  const f = useFormat();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const from = direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb;
  const to = direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands;
  const days = stripDays(today, date);
  const dateLabel = f.calendarDate(calendarDateForDisplay(date), { dateStyle: 'long' });

  useEffect(() => {
    // Centre the selected day inside the strip only (scrollIntoView would also
    // scroll the page).
    const strip = stripRef.current;
    const el = selectedRef.current;
    if (!strip || !el) return;
    strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2 });
  }, [date]);

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-card text-card-foreground border-ink shadow-pop relative flex items-center gap-3 rounded-2xl border-2 p-2">
        <div className="grid flex-1 grid-cols-1 divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="px-3 py-2">
            <div className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase">{t('from')}</div>
            <div className="font-display text-lg font-extrabold sm:text-xl" data-testid="route-from">
              {from}
            </div>
          </div>
          <div className="px-3 py-2 sm:pl-10">
            <div className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase">{t('to')}</div>
            <div className="font-display text-lg font-extrabold sm:text-xl" data-testid="route-to">
              {to}
            </div>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="bg-sun text-sun-foreground border-ink size-11 shrink-0 rounded-full shadow-[0_2px_0_0_var(--shadow-ink)] transition-transform hover:rotate-180 sm:absolute sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2"
          aria-label={t('swap')}
          onClick={() => onChange(date, direction === 'WToJ' ? 'JToW' : 'WToJ')}
        >
          <ArrowDownUp className="sm:hidden" />
          <ArrowRight className="hidden sm:block" />
        </Button>
      </div>

      <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="bg-card text-card-foreground border-ink shadow-pop-sm h-auto w-full justify-start gap-3 rounded-2xl border-2 px-4 py-2 text-left sm:w-72"
            data-testid="date-picker-trigger"
            aria-label={`${t('dateStrip')}: ${dateLabel}`}
          >
            <CalendarDays className="size-5 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase">
                {t('dateStrip')}
              </span>
              <span className="font-display truncate text-lg font-extrabold">{dateLabel}</span>
            </span>
            <ChevronDown className="size-4 shrink-0 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            autoFocus
            selected={calendarDateForDisplay(date)}
            defaultMonth={calendarDateForDisplay(date)}
            startMonth={calendarDateForDisplay(today)}
            disabled={{ before: calendarDateForDisplay(today) }}
            formatters={{
              formatCaption: m => f.calendarDate(m, { month: 'long', year: 'numeric' }),
              formatWeekdayName: d => f.calendarDate(d, { weekday: 'short' }).slice(0, 2),
            }}
            onSelect={picked => {
              setCalendarOpen(false);
              onChange(nextTravelDate(picked, date, today), direction);
            }}
          />
        </PopoverContent>
      </Popover>

      <div className="flex items-center gap-2">
        <div
          role="radiogroup"
          aria-label={t('dateStrip')}
          ref={stripRef}
          className="relative flex min-w-0 flex-1 snap-x scroll-px-3 scrollbar-none gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-20px),transparent)] px-3 py-1.5"
        >
          {days.map(({ date: d, offset }) => {
            const selected = d.compare(date) === 0;
            const js = calendarDateForDisplay(d);
            const top =
              offset === 0 ? t('today') : offset === 1 ? t('tomorrow') : f.calendarDate(js, { weekday: 'short' });
            return (
              <button
                key={d.toString()}
                ref={selected ? selectedRef : undefined}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange(d, direction)}
                className={cn(
                  'focus-visible:ring-sun flex min-w-[4.25rem] snap-start flex-col items-center rounded-xl border-2 px-2.5 pt-1.5 pb-2 text-center transition-[transform,background-color] focus-visible:ring-2 focus-visible:outline-none',
                  selected
                    ? 'bg-sun text-sun-foreground border-ink shadow-pop-sm -rotate-2'
                    : 'bg-block-foreground/8 text-block-foreground hover:bg-block-foreground/15 border-transparent hover:-translate-y-0.5',
                )}
              >
                <span
                  className={cn('text-[11px] font-semibold whitespace-nowrap', selected ? 'opacity-80' : 'opacity-70')}
                >
                  {top}
                </span>
                <span className="font-display tabular text-2xl leading-none font-extrabold">
                  {f.calendarDate(js, { day: 'numeric' })}
                </span>
                <span className="text-[11px] font-bold uppercase opacity-80">
                  {f.calendarDate(js, { month: 'short' })}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
