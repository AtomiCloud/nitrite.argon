'use client';

import type { CalendarDate } from '@internationalized/date';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { DayPicker } from 'react-day-picker';
import { useFormat } from '@/hooks/use-format';
import {
  fromPickerDate,
  initialMonth,
  isDayDisabled,
  monthOptions,
  nextRange,
  shiftMonth,
  toPickerDate,
  withMonth,
  withYear,
  yearOptions,
  type DateBounds,
  type DayRange,
} from '@/lib/time/date-picker';
import { singaporeToday } from '@/lib/time/singapore';

/*
 * The calendar grid of THE date picker (./date-picker.tsx), in its own module: react-day-picker and date-fns are
 * ~35 KB gzipped, and no page needs them until someone opens a calendar. date-picker.tsx loads this on idle after
 * the page is up, or at once when a trigger is touched, so the popover still opens on a ready calendar.
 */

// 44px touch targets on phones, BunnyBooker's compact 36px from `sm` up.
const navButton =
  'border-input bg-card text-foreground hover:bg-secondary focus-visible:ring-ring/50 inline-flex size-11 shrink-0 items-center justify-center rounded-xl border-2 outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-35 sm:size-9';

const selectClass =
  'border-input bg-card text-foreground focus-visible:ring-ring/50 hover:border-ink/40 h-11 w-full cursor-pointer appearance-none rounded-xl border-2 pr-7 pl-2.5 text-base font-semibold sm:text-sm outline-none focus-visible:ring-[3px] sm:h-9';

/** The calendar itself. Mounted only while the popover is open, so it re-opens on the chosen month every time. */
export default function DatePanel({
  range,
  selected,
  today: todayProp,
  bounds,
  isDateDisabled,
  onDay,
  onRange,
}: {
  range: boolean;
  selected: DayRange;
  today?: CalendarDate;
  bounds: DateBounds;
  isDateDisabled?: (day: CalendarDate) => boolean;
  onDay: (day: CalendarDate) => void;
  onRange?: (range: DayRange) => void;
}) {
  const t = useTranslations('calendar');
  const f = useFormat();
  const today = React.useMemo(() => todayProp ?? singaporeToday(), [todayProp]);
  const [draft, setDraft] = React.useState<DayRange>(selected);
  const anchor = selected.from;
  const [month, setMonth] = React.useState(() => initialMonth({ value: anchor, today, ...bounds }));
  const prev = shiftMonth(month, -1, bounds);
  const next = shiftMonth(month, 1, bounds);
  const years = yearOptions({ anchor: anchor ?? month, today, ...bounds });
  const months = monthOptions(month.year, bounds);
  const monthName = (m: number) => f.calendarDate(new Date(2021, m - 1, 1), { month: 'long' });
  const yearName = (y: number) => f.calendarDate(new Date(y, 0, 1), { year: 'numeric' });

  const shown = range ? draft : selected;
  const common = {
    hideNavigation: true,
    showOutsideDays: true,
    autoFocus: true,
    month: toPickerDate(month),
    onMonthChange: (m: Date) => setMonth(initialMonth({ value: fromPickerDate(m), today, ...bounds })),
    today: toPickerDate(today),
    disabled: (d: Date) => isDayDisabled(fromPickerDate(d), bounds, isDateDisabled),
    // one handler for mouse and keyboard: Enter on a focused day clicks it
    onDayClick: (d: Date, modifiers: { disabled?: boolean }) => {
      if (modifiers.disabled) return;
      const day = fromPickerDate(d);
      if (!range) return onDay(day);
      const updated = nextRange(draft, day);
      setDraft(updated);
      onRange?.(updated);
    },
  };

  return (
    <div
      data-slot="date-picker-panel"
      className="flex w-[min(22rem,calc(100vw-0.75rem))] max-w-full flex-col gap-1.5 sm:w-[18.5rem]"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className={navButton}
          aria-label={t('previousMonth')}
          disabled={!prev}
          onClick={() => prev && setMonth(prev)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <label className="relative min-w-0 flex-[3]">
          <select
            aria-label={t('selectMonth')}
            className={selectClass}
            value={month.month}
            onChange={e => setMonth(withMonth(month, Number(e.target.value), bounds))}
          >
            {months.map(m => (
              <option key={m.month} value={m.month} disabled={m.disabled}>
                {monthName(m.month)}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 opacity-60"
            aria-hidden="true"
          />
        </label>
        <label className="relative min-w-0 flex-[2]">
          <select
            aria-label={t('selectYear')}
            className={selectClass}
            value={month.year}
            onChange={e => setMonth(withYear(month, Number(e.target.value), bounds))}
          >
            {years.map(y => (
              <option key={y} value={y}>
                {yearName(y)}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 opacity-60"
            aria-hidden="true"
          />
        </label>
        <button
          type="button"
          className={navButton}
          aria-label={t('nextMonth')}
          disabled={!next}
          onClick={() => next && setMonth(next)}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <DayPicker
        {...common}
        {...(range
          ? {
              mode: 'range' as const,
              selected: shown.from
                ? { from: toPickerDate(shown.from), to: shown.to ? toPickerDate(shown.to) : undefined }
                : undefined,
            }
          : { mode: 'single' as const, selected: shown.from ? toPickerDate(shown.from) : undefined })}
        formatters={{
          formatWeekdayName: d => f.calendarDate(d, { weekday: 'short' }).slice(0, 2),
        }}
        labels={{
          labelDayButton: d => f.calendarDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
          labelGrid: d => f.calendarDate(d, { month: 'long', year: 'numeric' }),
        }}
        classNames={{
          root: 'w-full',
          months: 'w-full',
          month: 'w-full',
          month_caption: 'hidden',
          month_grid: 'w-full border-collapse',
          weekdays: 'flex',
          weekday: 'text-muted-foreground h-8 flex-1 text-center text-xs leading-8 font-medium select-none',
          week: 'flex w-full',
          day: "group/day relative h-11 flex-1 p-0 text-center select-none sm:h-9 data-[today=true]:after:pointer-events-none data-[today=true]:after:absolute data-[today=true]:after:bottom-1 data-[today=true]:after:left-1/2 data-[today=true]:after:size-1 data-[today=true]:after:-translate-x-1/2 data-[today=true]:after:rounded-full data-[today=true]:after:bg-catch data-[today=true]:after:content-['']",
          day_button:
            'text-foreground hover:bg-secondary focus-visible:border-ring focus-visible:ring-ring/50 inline-flex h-11 w-full items-center justify-center rounded-xl border-2 border-transparent text-sm sm:h-9 font-medium tabular-nums outline-none focus-visible:ring-[3px] group-data-[selected=true]/day:bg-primary group-data-[selected=true]/day:text-primary-foreground group-data-[selected=true]/day:border-primary group-data-[selected=true]/day:shadow-[0_2px_0_0_var(--primary-deep)] group-data-[selected=true]/day:hover:bg-primary group-data-[outside=true]/day:pointer-events-none group-data-[outside=true]/day:opacity-30 group-data-[disabled=true]/day:text-muted-foreground/60 group-data-[disabled=true]/day:pointer-events-none [td[data-disabled=true]:not([data-outside=true])_&]:line-through [td[data-disabled=true]:not([data-outside=true])_&]:decoration-1',
          // between the two ends of a range: a soft band instead of solid ink
          range_middle:
            '[&_button]:!bg-accent [&_button]:!text-accent-foreground [&_button]:!border-transparent [&_button]:!shadow-none [&_button]:!rounded-none',
          range_start: '[&_button]:!rounded-r-none',
          range_end: '[&_button]:!rounded-l-none',
        }}
      />
    </div>
  );
}
