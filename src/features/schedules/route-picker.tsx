'use client';
import { CalendarDate } from '@internationalized/date';
import { ArrowDownUp, ArrowRight, CalendarDays } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFormat } from '@/hooks/use-format';
import { brand } from '@/lib/brand';
import { calendarDateForDisplay } from '@/lib/time/singapore';
import { cn } from '@/lib/utils';
import { stripDays } from './date-strip';
import type { Direction } from './query';

/**
 * Route + date selection (Mobbin refs: Trainline route header with swap,
 * Klook / American Airlines horizontal date strip, calendar for far dates).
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
      <div className="bg-card text-card-foreground ring-border relative flex items-center gap-3 rounded-2xl p-2 shadow-sm ring-1">
        <div className="grid flex-1 grid-cols-1 divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="px-3 py-2">
            <div className="text-muted-foreground text-xs font-medium">{t('from')}</div>
            <div className="text-base font-semibold sm:text-lg" data-testid="route-from">
              {from}
            </div>
          </div>
          <div className="px-3 py-2 sm:pl-6">
            <div className="text-muted-foreground text-xs font-medium">{t('to')}</div>
            <div className="text-base font-semibold sm:text-lg" data-testid="route-to">
              {to}
            </div>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="sm:ring-card size-11 shrink-0 rounded-full sm:absolute sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:ring-4"
          aria-label={t('swap')}
          onClick={() => onChange(date, direction === 'WToJ' ? 'JToW' : 'WToJ')}
        >
          <ArrowDownUp className="sm:hidden" />
          <ArrowRight className="hidden sm:block" />
        </Button>
      </div>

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
                  'focus-visible:ring-ring flex min-w-[4.5rem] snap-start flex-col items-center rounded-xl border px-3 py-2 text-center transition-colors focus-visible:ring-2 focus-visible:outline-none',
                  selected
                    ? 'bg-primary text-primary-foreground border-white shadow-md ring-2 ring-white'
                    : 'bg-card hover:border-primary/40 hover:bg-accent',
                )}
              >
                <span className={cn('text-xs', selected ? 'opacity-90' : 'text-muted-foreground')}>{top}</span>
                <span className="text-sm font-semibold whitespace-nowrap">
                  {f.calendarDate(js, { day: 'numeric', month: 'short' })}
                </span>
              </button>
            );
          })}
        </div>
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-14 shrink-0 rounded-xl"
              aria-label={t('pickDate')}
            >
              <CalendarDays className="size-5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <Calendar
              mode="single"
              selected={calendarDateForDisplay(date)}
              defaultMonth={calendarDateForDisplay(date)}
              disabled={{ before: calendarDateForDisplay(today) }}
              onSelect={d => {
                if (!d) return;
                setCalendarOpen(false);
                onChange(new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate()), direction);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
