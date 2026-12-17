'use client';

import { CalendarDate } from '@internationalized/date';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { DayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFormat } from '@/hooks/use-format';
import {
  fromPickerDate,
  initialMonth,
  isDayDisabled,
  joinDateTime,
  splitDateTime,
  monthOptions,
  shiftMonth,
  toPickerDate,
  withMonth,
  withYear,
  yearOptions,
  type DateBounds,
} from '@/lib/time/date-picker';
import { singaporeToday } from '@/lib/time/singapore';
import { cn } from '@/lib/utils';

/**
 * THE date picker: every place the app picks a day uses this one component, so the
 * trigger, the popover, the month/year navigation and the day states look and behave
 * the same everywhere (modelled on BunnyBooker's calendar, in SnatcherSeal colours).
 *
 * - `value` / `onChange` speak zone-less CalendarDates; convert at the edge (parseZincDate,
 *   parseIsoDay, ...). `onChange(undefined)` only happens when `clearable`.
 * - `min` / `max` are inclusive; `isDateDisabled` closes extra days (e.g. fully booked ones).
 * - "Today" is the Singapore day, not the browser's.
 * - Keyboard: Enter/Space opens, arrows move by day/week, PageUp/PageDown by month,
 *   Home/End to the week edge, Enter picks, Esc closes and returns focus to the trigger.
 */
export type DatePickerProps = {
  value: CalendarDate | null | undefined;
  onChange: (value: CalendarDate | undefined) => void;
  /** Shown when nothing is chosen. */
  placeholder: string;
  min?: CalendarDate;
  max?: CalendarDate;
  isDateDisabled?: (day: CalendarDate) => boolean;
  /** Show a clear button and let a click on the chosen day clear it. */
  clearable?: boolean;
  /** Accessible name prefix when no <label htmlFor={id}> names the trigger: "Label: 17 December 2026". */
  label?: string;
  id?: string;
  /** Spelling of the chosen day on the button: "17 December 2026" (default) or "17 Dec 2026" for tight two-up rows. */
  dateStyle?: 'long' | 'medium';
  /** `md` = 44px (filters, rows), `lg` = 48px (form fields). */
  size?: 'md' | 'lg';
  disabled?: boolean;
  /** Layout only (width / flex); the look never varies. */
  className?: string;
  /** Override "today" (tests); defaults to the Singapore day. */
  today?: CalendarDate;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'data-testid'?: string;
  ref?: React.Ref<HTMLButtonElement>;
};

export function DatePicker({
  value,
  onChange,
  placeholder,
  min,
  max,
  isDateDisabled,
  clearable = false,
  label,
  id,
  dateStyle = 'long',
  size = 'md',
  disabled,
  className,
  today: todayProp,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'data-testid': testId,
  ref,
}: DatePickerProps) {
  const t = useTranslations('calendar');
  const f = useFormat();
  const [open, setOpen] = React.useState(false);
  const today = React.useMemo(() => todayProp ?? singaporeToday(), [todayProp]);
  const text = value ? f.calendarDate(toPickerDate(value), { dateStyle }) : placeholder;

  return (
    <div className={cn('flex min-w-0 gap-1.5', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            ref={ref}
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={label ? `${label}: ${text}` : undefined}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            data-slot="date-picker-trigger"
            data-testid={testId}
            data-empty={value ? undefined : 'true'}
            className={cn(
              'min-w-0 flex-1 justify-start gap-2 font-normal has-[>svg]:px-3',
              size === 'lg' ? 'h-12 text-base' : 'h-11',
              !value && 'text-muted-foreground',
            )}
          >
            <CalendarDays aria-hidden="true" />
            <span className="truncate">{text}</span>
            <ChevronDown className="ml-auto opacity-60" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={8}
          // land on the chosen day (or today) instead of the first control, so arrows/Enter work at once
          onOpenAutoFocus={e => {
            e.preventDefault();
            const panel = e.currentTarget as HTMLElement;
            panel
              .querySelector<HTMLElement>(
                'td[data-selected=true] button, td[data-today=true] button, [role=grid] button:not([disabled])',
              )
              ?.focus();
          }}
          className="border-ink shadow-pop-sm w-auto max-w-[calc(100vw-1rem)] rounded-2xl border-2 p-3"
        >
          <DatePanel
            value={value ?? undefined}
            today={today}
            bounds={{ min, max }}
            isDateDisabled={isDateDisabled}
            onPick={picked => {
              setOpen(false);
              if (picked) onChange(picked);
              else if (clearable) onChange(undefined);
            }}
          />
        </PopoverContent>
      </Popover>
      {clearable && value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={size === 'lg' ? 'size-12' : 'size-11'}
          aria-label={t('clear')}
          data-slot="date-picker-clear"
          disabled={disabled}
          onClick={() => onChange(undefined)}
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}

const navButton =
  'border-input bg-card text-foreground hover:bg-secondary focus-visible:ring-ring/50 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border-2 outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-35';

const selectClass =
  'border-input bg-card text-foreground focus-visible:ring-ring/50 hover:border-ink/40 h-9 w-full cursor-pointer appearance-none rounded-xl border-2 pr-7 pl-2.5 text-sm font-semibold outline-none focus-visible:ring-[3px]';

/** The calendar itself. Mounted only while the popover is open, so it re-opens on the chosen month every time. */
function DatePanel({
  value,
  today,
  bounds,
  isDateDisabled,
  onPick,
}: {
  value: CalendarDate | undefined;
  today: CalendarDate;
  bounds: DateBounds;
  isDateDisabled?: (day: CalendarDate) => boolean;
  onPick: (day: CalendarDate | undefined) => void;
}) {
  const t = useTranslations('calendar');
  const f = useFormat();
  const [month, setMonth] = React.useState(() => initialMonth({ value, today, ...bounds }));
  const prev = shiftMonth(month, -1, bounds);
  const next = shiftMonth(month, 1, bounds);
  const years = yearOptions({ anchor: value ?? month, today, ...bounds });
  const months = monthOptions(month.year, bounds);
  const monthName = (m: number) => f.calendarDate(new Date(2021, m - 1, 1), { month: 'long' });
  const yearName = (y: number) => f.calendarDate(new Date(y, 0, 1), { year: 'numeric' });

  return (
    <div data-slot="date-picker-panel" className="flex w-[17.5rem] max-w-full flex-col gap-2">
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
        mode="single"
        autoFocus
        hideNavigation
        showOutsideDays
        month={toPickerDate(month)}
        onMonthChange={m => setMonth(initialMonth({ value: fromPickerDate(m), today, ...bounds }))}
        startMonth={bounds.min ? toPickerDate(bounds.min) : undefined}
        endMonth={bounds.max ? toPickerDate(bounds.max) : undefined}
        selected={value ? toPickerDate(value) : undefined}
        today={toPickerDate(today)}
        disabled={d => isDayDisabled(fromPickerDate(d), bounds, isDateDisabled)}
        onSelect={d => onPick(d ? fromPickerDate(d) : undefined)}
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
          weekday:
            'text-muted-foreground size-10 flex-1 py-1.5 text-center text-[11px] font-bold tracking-wide uppercase select-none',
          week: 'mt-0.5 flex w-full',
          day: 'group/day relative size-10 flex-1 p-0 text-center select-none',
          day_button:
            'text-foreground hover:bg-secondary focus-visible:border-ring focus-visible:ring-ring/50 inline-flex size-10 w-full items-center justify-center rounded-xl border-2 border-transparent text-sm font-medium tabular-nums outline-none focus-visible:ring-[3px] group-data-[today=true]/day:bg-accent group-data-[today=true]/day:text-accent-foreground group-data-[today=true]/day:border-ink/25 group-data-[selected=true]/day:bg-primary group-data-[selected=true]/day:text-primary-foreground group-data-[selected=true]/day:border-primary group-data-[selected=true]/day:shadow-[0_2px_0_0_var(--primary-deep)] group-data-[selected=true]/day:hover:bg-primary group-data-[outside=true]/day:pointer-events-none group-data-[outside=true]/day:opacity-30 group-data-[disabled=true]/day:pointer-events-none group-data-[disabled=true]/day:opacity-35',
        }}
      />
    </div>
  );
}

/**
 * The same picker plus a time, for the two admin forms that schedule something at a
 * moment (fee / FX rate "effective from"). The value is a `yyyy-MM-ddTHH:mm` string in the
 * admin's local zone; "" means "not set" (the forms read that as "immediately").
 */
export function DateTimePicker({
  value,
  onChange,
  min,
  placeholder,
  timeLabel,
  id,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'data-testid': testId,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Same `yyyy-MM-ddTHH:mm` format; only its day closes earlier days in the calendar. */
  min?: string;
  placeholder: string;
  /** Accessible name of the time field. */
  timeLabel: string;
  id?: string;
  className?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'data-testid'?: string;
}) {
  const { day, time } = splitDateTime(value);
  const minDay = splitDateTime(min).day;
  return (
    <div className={cn('flex min-w-0 flex-wrap gap-2', className)}>
      <DatePicker
        id={id}
        clearable
        value={day}
        min={minDay}
        placeholder={placeholder}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        data-testid={testId}
        className="min-w-48 flex-1"
        onChange={picked => onChange(picked ? joinDateTime(picked, time || splitDateTime(min).time) : '')}
      />
      <Input
        type="time"
        aria-label={timeLabel}
        disabled={!day}
        value={day ? time || '00:00' : ''}
        aria-invalid={ariaInvalid}
        onChange={e => onChange(joinDateTime(day, e.target.value))}
        className="h-11 w-32 shrink-0"
      />
    </div>
  );
}
