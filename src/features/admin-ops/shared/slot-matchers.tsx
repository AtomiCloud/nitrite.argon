'use client';
import { CalendarDate } from '@internationalized/date';
import { calendarDateForDisplay } from '@/lib/time/singapore';
import { CalendarIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import type { MatcherDraft, MatcherErrorKey } from './matchers';
import { DAYS_OF_WEEK, HALF_HOURS, LEAD_TIME_HOURS, withValue } from './times';

/**
 * Optional slot conditions + schedule window, shared by the discount and the
 * cost-policy dialogs. Controlled: the dialog owns the `MatcherDraft` and
 * calls `validateMatchers` / `buildMatchers` (./matchers) on save.
 * "No typing where a tap works": every value is a calendar or a select.
 *
 * `leadMode` picks the lead-time wording: `under` for cost policies
 * (late purchases), `atLeast` for discounts (early purchases).
 */
export function SlotMatchersFields({
  draft,
  onChange,
  errors,
  leadMode,
  timeOptions = HALF_HOURS,
}: {
  draft: MatcherDraft;
  onChange: (next: MatcherDraft) => void;
  errors: MatcherErrorKey[];
  leadMode: 'under' | 'atLeast';
  /** slots to offer for "departure time" (default: every half hour) */
  timeOptions?: string[];
}) {
  const t = useTranslations('admin.costs.policies');
  const td = useTranslations('discounts.matchers');
  const tDay = useTranslations('stats.days');
  const tDir = useTranslations('bookings.list');
  const f = useFormat();
  const set = (patch: Partial<MatcherDraft>) => onChange({ ...draft, ...patch });
  const uid = useId();

  const dirLabel = (v: string) => tDir(v === 'WToJ' ? 'woodlandsToJb' : 'jbToWoodlands');
  const leadLabel = (h: number) =>
    leadMode === 'under' ? t('leadUnder', { hours: h }) : td('leadAtLeast', { hours: h });
  const leadTitle = leadMode === 'under' ? t('matchLead') : td('matchLead');
  const leadPick = leadMode === 'under' ? t('pickLead') : td('pickLead');
  const leadOptions = LEAD_TIME_HOURS.map(String);
  if (draft.lead != null && !leadOptions.includes(draft.lead)) leadOptions.unshift(draft.lead);

  const row = (key: string, label: string, on: boolean, toggle: (v: boolean) => void, control: React.ReactNode) => (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      <div className="flex min-h-11 items-center gap-3 sm:w-44 sm:shrink-0">
        <Switch id={`${uid}-${key}`} checked={on} onCheckedChange={toggle} aria-label={label} />
        <label htmlFor={`${uid}-${key}`} className="text-sm font-medium">
          {label}
        </label>
      </div>
      {on ? <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{control}</div> : null}
    </div>
  );

  // The calendar widget speaks local Date; the draft holds a zone-less PlainDate. Convert only at this edge.
  const datePicker = (
    value: CalendarDate | undefined,
    onPick: (d: CalendarDate | undefined) => void,
    label: string,
  ) => {
    const shown = value ? calendarDateForDisplay(value) : undefined;
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-label={label}
            className={cn('h-10 min-w-40 justify-start font-normal', !value && 'text-muted-foreground')}
          >
            <CalendarIcon aria-hidden="true" />
            {shown ? f.calendarDate(shown) : t('pickDate')}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={shown}
            defaultMonth={shown}
            onSelect={d => onPick(d ? new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate()) : undefined)}
          />
        </PopoverContent>
      </Popover>
    );
  };

  const timeSelect = (value: string | undefined, onPick: (v: string) => void, label: string, options: string[]) => (
    <Select value={value ?? ''} onValueChange={onPick}>
      <SelectTrigger className="h-10 min-w-32 data-[size=default]:h-11 md:data-[size=default]:h-10" aria-label={label}>
        <SelectValue placeholder={t('pickTime')} />
      </SelectTrigger>
      <SelectContent className="max-h-64">
        {withValue(options, value).map(x => (
          <SelectItem key={x} value={x}>
            {f.clock(x)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const simpleSelect = (
    value: string | undefined,
    onPick: (v: string) => void,
    label: string,
    placeholder: string,
    options: { value: string; label: string }[],
  ) => (
    <Select value={value ?? ''} onValueChange={onPick}>
      <SelectTrigger className="h-10 min-w-48 data-[size=default]:h-11 md:data-[size=default]:h-10" aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map(o => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-semibold">{t('matchersLabel')}</legend>
      <p className="text-muted-foreground text-sm">{leadMode === 'atLeast' ? td('hint') : t('matchersHint')}</p>

      {row(
        'date',
        t('matchDate'),
        draft.useDate,
        v => set({ useDate: v }),
        datePicker(draft.date, d => set({ date: d }), t('matchDate')),
      )}
      {row(
        'time',
        t('matchTime'),
        draft.useTime,
        v => set({ useTime: v }),
        timeSelect(draft.time, v => set({ time: v }), t('matchTime'), timeOptions),
      )}
      {row(
        'day',
        t('matchDay'),
        draft.useDay,
        v => set({ useDay: v }),
        simpleSelect(
          draft.day,
          v => set({ day: v }),
          t('matchDay'),
          t('pickDay'),
          DAYS_OF_WEEK.map(d => ({ value: d, label: tDay(d.toLowerCase()) })),
        ),
      )}
      {row(
        'direction',
        t('matchDirection'),
        draft.useDirection,
        v => set({ useDirection: v }),
        simpleSelect(
          draft.direction,
          v => set({ direction: v }),
          t('matchDirection'),
          t('pickDirection'),
          ['JToW', 'WToJ'].map(d => ({ value: d, label: dirLabel(d) })),
        ),
      )}
      {row(
        'lead',
        leadTitle,
        draft.useLead,
        v => set({ useLead: v }),
        simpleSelect(
          draft.lead,
          v => set({ lead: v }),
          leadTitle,
          leadPick,
          leadOptions.map(h => ({ value: h, label: leadLabel(Number(h)) })),
        ),
      )}

      <div className="text-sm font-semibold">{t('windowLabel')}</div>
      {row(
        'effective',
        t('effectiveFrom'),
        draft.useEffective,
        v => set({ useEffective: v }),
        <>
          {datePicker(draft.effectiveDate, d => set({ effectiveDate: d }), t('effectiveFrom'))}
          {timeSelect(draft.effectiveTime, v => set({ effectiveTime: v }), t('effectiveFrom'), HALF_HOURS)}
        </>,
      )}
      {row(
        'expiry',
        t('expiresAt'),
        draft.useExpiry,
        v => set({ useExpiry: v }),
        <>
          {datePicker(draft.expiryDate, d => set({ expiryDate: d }), t('expiresAt'))}
          {timeSelect(draft.expiryTime, v => set({ expiryTime: v }), t('expiresAt'), HALF_HOURS)}
        </>,
      )}

      {errors.length > 0 ? (
        <ul className="flex flex-col gap-1" role="alert">
          {errors.map(k => (
            <li key={k} className="text-destructive text-sm">
              {t(`errors.${k}`)}
            </li>
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}
