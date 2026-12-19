'use client';

import type { CalendarDate } from '@internationalized/date';
import { CalendarDays, ChevronDown, Clock, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormat } from '@/hooks/use-format';
import {
  isCompleteRange,
  joinDateTime,
  splitDateTime,
  toPickerDate,
  type DateBounds,
  type DayRange,
} from '@/lib/time/date-picker';
import { cn } from '@/lib/utils';

// The calendar grid (react-day-picker + date-fns) is its own chunk: pages ship without it and fetch it on idle once
// they are loaded, or the moment a trigger is touched, so a popover still opens on a ready calendar.
const loadPanel = () => import('./date-panel');
const DatePanel = dynamic(loadPanel, { ssr: false, loading: () => <PanelPlaceholder /> });

let panelRequested = false;
function preloadPanel() {
  if (panelRequested) return;
  panelRequested = true;
  // a failed early fetch is not fatal: opening the popover asks again
  loadPanel().catch(() => {
    panelRequested = false;
  });
}

/** Fetch the calendar chunk after the page has finished loading, when the browser is idle. */
function usePanelOnIdle() {
  React.useEffect(() => {
    let idle: number | undefined;
    const schedule = () => {
      idle = window.requestIdleCallback
        ? window.requestIdleCallback(preloadPanel, { timeout: 5000 })
        : window.setTimeout(preloadPanel, 1500);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    return () => {
      window.removeEventListener('load', schedule);
      if (idle === undefined) return;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, []);
}

/**
 * Same footprint as the calendar, so the popover does not jump when the grid arrives. It takes focus while the chunk
 * loads (focus stays in the popover, Esc still closes it); the grid then moves focus to the chosen day (DayPicker
 * autoFocus), as a ready calendar would on open.
 */
function PanelPlaceholder() {
  const t = useTranslations('actions');
  return (
    <div
      data-slot="date-picker-panel-loading"
      role="status"
      aria-busy="true"
      tabIndex={-1}
      className="flex w-[min(22rem,calc(100vw-0.75rem))] max-w-full flex-col gap-1.5 sm:w-[18.5rem]"
    >
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="h-11 rounded-xl sm:h-9" />
      <Skeleton className="h-[18.5rem] rounded-xl sm:h-[15.5rem]" />
    </div>
  );
}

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
  usePanelOnIdle();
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
            onPointerEnter={preloadPanel}
            onPointerDown={preloadPanel}
            onFocus={preloadPanel}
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
            {/* cut only when the field is too narrow; the whole text is then a hover away */}
            <span className="truncate" title={text}>
              {text}
            </span>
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
                'td[data-selected=true] button, td[data-today=true] button, [role=grid] button:not([disabled]), [data-slot=date-picker-panel-loading]',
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
