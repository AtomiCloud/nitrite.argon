'use client';

import { CalendarDate } from '@internationalized/date';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { DayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFormat } from '@/hooks/use-format';
import {
  fromPickerDate,
  initialMonth,
  isCompleteRange,
  isDayDisabled,
  joinDateTime,
  monthOptions,
  nextRange,
  shiftMonth,
  splitDateTime,
  toPickerDate,
  withMonth,
  withYear,
  yearOptions,
  type DateBounds,
  type DayRange,
} from '@/lib/time/date-picker';
import { singaporeToday } from '@/lib/time/singapore';
import { cn } from '@/lib/utils';

/**
 * THE date picker: every place the app picks a day uses this one component, so the
 * trigger, the popover, the month/year navigation and the day states look and behave
 * the same everywhere (modelled on BunnyBooker's calendar, in SnatcherSeal colours).
 * `DatePicker` picks one day, `DateRangePicker` a From/To pair in one popover (BunnyBooker's
 * range calendar) and `DateTimePicker` a day plus a time; all three share the trigger and calendar.
 *
 * - Values are zone-less CalendarDates; convert at the edge (parseZincDay, parseIsoDay, ...).
 * - `min` / `max` are inclusive; `isDateDisabled` closes extra days (e.g. fully booked ones).
 * - "Today" is the Singapore day, not the browser's.
 * - Accessible name: pass `labelId` (the id of the visible <label>) or `label`; the chosen date
 *   is always part of the name, and the popover and Clear button are named after the field.
 * - Keyboard: Enter/Space opens and lands on the chosen day, arrows move by day/week,
 *   PageUp/PageDown by month, Home/End to the week edge, Enter picks, Esc closes and returns focus.
 */
type TriggerProps = {
  /** Shown when nothing is chosen. */
  placeholder: string;
  /** Accessible name when no visible <label> exists; the chosen date is appended. */
  label?: string;
  /** id of the visible <label> naming this field; the chosen date is appended to it. */
  labelId?: string;
  id?: string;
  /** `md` = 44px (filters, rows), `lg` = 48px (form fields). */
  size?: 'md' | 'lg' | 'compact';
  disabled?: boolean;
  /** Layout only (width / flex); the look never varies. */
  className?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'data-testid'?: string;
  ref?: React.Ref<HTMLButtonElement>;
};

type BoundsProps = DateBounds & {
  isDateDisabled?: (day: CalendarDate) => boolean;
  /** Override "today" (tests, server-provided); defaults to the Singapore day. */
  today?: CalendarDate;
};

export type DatePickerProps = TriggerProps &
  BoundsProps & {
    value: CalendarDate | null | undefined;
    /** `undefined` only when `clearable`. */
    onChange: (value: CalendarDate | undefined) => void;
    /** Show a clear button and let a click on the chosen day clear it. */
    clearable?: boolean;
  };

export function DatePicker({
  value,
  onChange,
  min,
  max,
  isDateDisabled,
  today: todayProp,
  clearable = false,
  ...trigger
}: DatePickerProps) {
  const f = useFormat();
  const [open, setOpen] = React.useState(false);
  const text = value ? f.calendarDate(toPickerDate(value), { dateStyle: 'long' }) : trigger.placeholder;
  return (
    <PickerShell
      {...trigger}
      text={text}
      empty={!value}
      open={open}
      onOpenChange={setOpen}
      clearable={clearable && Boolean(value)}
      onClear={() => onChange(undefined)}
    >
      <DatePanel
        range={false}
        selected={{ from: value ?? undefined }}
        today={todayProp}
        bounds={{ min, max }}
        isDateDisabled={isDateDisabled}
        onDay={day => {
          setOpen(false);
          if (value && day.compare(value) === 0 && clearable) onChange(undefined);
          else onChange(day);
        }}
      />
    </PickerShell>
  );
}

export type DateRangePickerProps = TriggerProps &
  BoundsProps & {
    value: DayRange;
    /** Called once a range is complete, or with `{}` when cleared. */
    onChange: (value: DayRange) => void;
    clearable?: boolean;
  };

/** One trigger, one calendar: click the first day, then the last (BunnyBooker's range picker). */
export function DateRangePicker({
  value,
  onChange,
  min,
  max,
  isDateDisabled,
  today: todayProp,
  clearable = true,
  ...trigger
}: DateRangePickerProps) {
  const f = useFormat();
  const [open, setOpen] = React.useState(false);
  const fmt = (d: CalendarDate) => f.calendarDate(toPickerDate(d), { dateStyle: 'medium' });
  const text = value.from
    ? value.to
      ? `${fmt(value.from)} – ${fmt(value.to)}`
      : fmt(value.from)
    : trigger.placeholder;
  return (
    <PickerShell
      {...trigger}
      text={text}
      empty={!value.from}
      open={open}
      onOpenChange={setOpen}
      clearable={clearable && Boolean(value.from)}
      onClear={() => onChange({})}
    >
      <DatePanel
        range
        selected={value}
        today={todayProp}
        bounds={{ min, max }}
        isDateDisabled={isDateDisabled}
        onDay={() => undefined}
        onRange={range => {
          if (!isCompleteRange(range)) return;
          setOpen(false);
          onChange(range);
        }}
      />
    </PickerShell>
  );
}

/** The trigger button (+ optional clear button) and the popover frame every picker shares. */
function PickerShell({
  text,
  empty,
  open,
  onOpenChange,
  clearable,
  onClear,
  children,
  placeholder,
  label,
  labelId,
  id,
  size = 'md',
  disabled,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'data-testid': testId,
  ref,
}: TriggerProps & {
  text: string;
  empty: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clearable: boolean;
  onClear: () => void;
  children: React.ReactNode;
}) {
  const t = useTranslations('calendar');
  const own = React.useId();
  const triggerId = id ?? own;
  const name = label ?? placeholder;
  return (
    <div className={cn('flex min-w-44 gap-1.5', className)}>
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <Button
            ref={ref}
            id={triggerId}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-labelledby={labelId ? `${labelId} ${triggerId}` : undefined}
            aria-label={!labelId && label ? `${label}: ${text}` : undefined}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            data-slot="date-picker-trigger"
            data-testid={testId}
            data-empty={empty ? 'true' : undefined}
            className={cn(
              'min-w-0 flex-1 justify-start gap-2 font-normal has-[>svg]:px-3',
              // md and lg are THE field height (48px phone / 44px desktop); `compact` is a fixed 44px for dense filter bars
              size === 'compact' ? 'h-11' : 'h-(--field-h) text-base md:text-sm',
              // it is a field, not a button: no lift on hover / press (the same hover edge as Input and SelectTrigger)
              'hover:shadow-field active:shadow-field hover:translate-y-0 active:translate-y-0',
              // open = focused: a thick primary edge while the popover is up (Booking.com ref)
              'aria-expanded:border-primary aria-expanded:ring-primary/15 aria-expanded:ring-4',
              empty && 'text-muted-foreground',
            )}
          >
            <CalendarDays aria-hidden="true" />
            <span className="truncate">{text}</span>
            <ChevronDown className="ml-auto opacity-60" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={4}
          aria-label={labelId ? undefined : name}
          aria-labelledby={labelId}
          className="border-ink/25 w-auto max-w-[calc(100vw-0.5rem)] rounded-2xl border p-3 shadow-[0_12px_32px_-10px_color-mix(in_oklab,var(--ink)_40%,transparent)] max-[340px]:p-px"
          // land on the chosen day (or today) instead of the first control, so arrows/Enter work at once
          onOpenAutoFocus={e => {
            e.preventDefault();
            (e.currentTarget as HTMLElement)
              .querySelector<HTMLElement>(
                'td[data-selected=true] button, td[data-today=true] button, [role=grid] button:not([disabled])',
              )
              ?.focus();
          }}
        >
          {children}
        </PopoverContent>
      </Popover>
      {clearable ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={size === 'compact' ? 'size-11' : 'size-(--field-h)'}
          aria-label={`${t('clear')}: ${name}`}
          data-slot="date-picker-clear"
          disabled={disabled}
          onClick={onClear}
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}

// 44px touch targets on phones, BunnyBooker's compact 36px from `sm` up.
const navButton =
  'border-input bg-card text-foreground hover:bg-secondary focus-visible:ring-ring/50 inline-flex size-11 shrink-0 items-center justify-center rounded-xl border-2 outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-35 sm:size-9';

const selectClass =
  'border-input bg-card text-foreground focus-visible:ring-ring/50 hover:border-ink/40 h-11 w-full cursor-pointer appearance-none rounded-xl border-2 pr-7 pl-2.5 text-base font-semibold sm:text-sm outline-none focus-visible:ring-[3px] sm:h-9';

/** The calendar itself. Mounted only while the popover is open, so it re-opens on the chosen month every time. */
function DatePanel({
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

/**
 * The same picker plus a time, for the two admin forms that schedule something at a
 * moment (fee / FX rate "effective from"). The value is a `yyyy-MM-ddTHH:mm` string in the
 * admin's local zone; "" means "not set" (the forms read that as "immediately").
 */
export function DateTimePicker({
  value,
  onChange,
  min,
  timeLabel,
  className,
  ...trigger
}: Omit<TriggerProps, 'ref' | 'size' | 'disabled'> & {
  value: string;
  onChange: (value: string) => void;
  /** Same `yyyy-MM-ddTHH:mm` format; only its day closes earlier days in the calendar. */
  min?: string;
  /** Accessible name of the time field. */
  timeLabel: string;
}) {
  const { day, time } = splitDateTime(value);
  const minDay = splitDateTime(min).day;
  return (
    <div className={cn('flex min-w-0 flex-wrap gap-2', className)}>
      <DatePicker
        {...trigger}
        clearable
        value={day}
        min={minDay}
        className="min-w-52 flex-1"
        onChange={picked => onChange(picked ? joinDateTime(picked, time || splitDateTime(min).time) : '')}
      />
      <label
        className={cn(
          // the same face as the date trigger, so the pair reads as one control
          'border-input bg-card text-foreground focus-within:border-ring focus-within:ring-ring/50 inline-flex h-(--field-h) w-full items-center gap-2 rounded-xl border-2 px-3 text-base shadow-[0_2px_0_0_var(--input)] focus-within:ring-[3px] sm:w-36 md:text-sm',
          !day && 'text-muted-foreground opacity-60',
        )}
      >
        <Clock className="size-4 shrink-0" aria-hidden="true" />
        <input
          type="time"
          aria-label={timeLabel}
          disabled={!day}
          value={day ? time || '00:00' : ''}
          aria-invalid={trigger['aria-invalid']}
          onChange={e => onChange(joinDateTime(day, e.target.value))}
          className="min-w-0 flex-1 bg-transparent outline-none"
        />
      </label>
    </div>
  );
}
