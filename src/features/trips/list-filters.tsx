'use client';
import { ArrowUpDown, ChevronDown, Clock, FilterX, ListFilter, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useFormat } from '@/hooks/use-format';
import { fromZincDateString, toZincDateString } from '@/features/purchase/schema';
import { fromPickerDate, toPickerDate } from '@/lib/time/date-picker';
import { cn } from '@/lib/utils';
import { statusItem, statusRow, useStatusOptions } from './status-options';
import { SORT_KEYS, isSortBy, type BookingFilters } from './list-query';

const ANY = '__any__';

/**
 * A horizontally scrolling row that fades only the edge that still has more behind it (Mobbin ref: AllTrails chips).
 * A row that fits, or is scrolled to its end, shows no fade, so a cut-off chip reads as "more", never as "clipped".
 */
function ScrollFade({ children, className, ...rest }: React.ComponentProps<'div'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState<'none' | 'end' | 'start' | 'both'>('none');
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const start = el.scrollLeft > 4;
    const end = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
    setFade(start && end ? 'both' : start ? 'start' : end ? 'end' : 'none');
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // the observer reports once when it starts looking, which is the first measurement
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  return (
    <div
      ref={ref}
      onScroll={measure}
      data-fade={fade}
      className={cn(
        'data-[fade=both]:[mask-image:linear-gradient(to_right,transparent,black_2.5rem,black_calc(100%-2.5rem),transparent)] data-[fade=end]:[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] data-[fade=start]:[mask-image:linear-gradient(to_right,transparent,black_2.5rem)]',
        'sm:[mask-image:none]!',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
const TEXT_DEBOUNCE_MS = 300;

/** Free-text admin filter: local state while typing, pushed to the URL after a pause. */
function DebouncedInput({
  value,
  onCommit,
  placeholder,
  label,
  className,
}: {
  value: string;
  onCommit: (v: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(onCommit);
  useEffect(() => {
    latest.current = onCommit;
  });
  // follow the URL when it changes underneath us (back button, "clear filters")
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(value);
  }, [value]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  return (
    <div className={cn('relative', className)}>
      <Label className="sr-only">{label}</Label>
      <Search
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        aria-label={label}
        placeholder={placeholder}
        value={text}
        autoComplete="off"
        spellCheck={false}
        className="h-11 pl-9"
        onChange={e => {
          const v = e.target.value;
          setText(v);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => latest.current(v), TEXT_DEBOUNCE_MS);
        }}
      />
    </div>
  );
}

/**
 * Filters for the trips list (Mobbin refs: Meetup filter chips, Expensify /
 * Stripe filter bars). Status is a chip row (one tap); date, direction,
 * departure time and sort sit in a compact grid; admins also get the user /
 * passenger / passport text filters. The URL is the source of truth: every
 * change calls `onChange`, which resets to page 1.
 */
export function ListFilters({
  filters,
  isAdmin,
  maskedSearch = false,
  timings,
  pending,
  onChange,
  onClear,
}: {
  filters: BookingFilters;
  isAdmin: boolean;
  /** staff on someone else's bookings: name and passport are masked, so zinc refuses to search or sort by them */
  maskedSearch?: boolean;
  timings: string[];
  pending: boolean;
  onChange: (patch: Partial<Omit<BookingFilters, 'page'>>) => void;
  onClear: () => void;
}) {
  const t = useTranslations('bookings.list');
  const tt = useTranslations('trips.filters');
  const ts = useTranslations('bookings.slots');
  const statuses = useStatusOptions();
  const tb = useTranslations('busy');
  const f = useFormat();
  // phones: the secondary filters fold away so the trips stay above the fold
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const date = fromZincDateString(filters.date);

  const active =
    [
      filters.status,
      filters.date,
      filters.direction,
      filters.time,
      filters.sortBy,
      filters.passengerName,
      filters.passportNumber,
      filters.multiSlot,
      filters.partyId,
    ].filter(v => v !== '').length + (isAdmin && filters.userId ? 1 : 0);

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      <ScrollFade
        role="group"
        aria-label={tt('statusGroup')}
        className={cn(statusRow, 'scrollbar-none overflow-x-auto')}
      >
        {statuses.map(({ value: s, label }) => {
          const on = filters.status === s;
          return (
            <button
              key={s || 'all'}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ status: s })}
              data-testid={`status-chip-${s || 'all'}`}
              className={cn(
                statusItem,
                'focus-visible:ring-ring transition-colors focus-visible:ring-2 focus-visible:outline-none',
                on ? 'bg-primary text-primary-foreground border-primary' : 'bg-card hover:bg-accent',
              )}
            >
              {label}
            </button>
          );
        })}
      </ScrollFade>

      <div className="surface flex flex-col gap-3 p-3 sm:p-4">
        <Button
          type="button"
          variant="ghost"
          className="h-11 w-full justify-between px-2 sm:hidden"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(o => !o)}
          data-testid="filters-toggle"
        >
          <span className="inline-flex items-center gap-2">
            <ListFilter aria-hidden="true" />
            {tt('toggle')}
            {active > 0 ? (
              <span className="bg-primary text-primary-foreground rounded-full px-2 text-xs">{active}</span>
            ) : null}
          </span>
          <ChevronDown className={cn('transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </Button>
        {isAdmin ? (
          <div className={cn('gap-3 lg:grid-cols-3', open ? 'grid' : 'hidden sm:grid')}>
            <DebouncedInput
              value={filters.userId}
              onCommit={v => onChange({ userId: v.trim() })}
              placeholder={t('filterByUserId')}
              label={t('filterByUserId')}
            />
            {maskedSearch ? null : (
              <>
                <DebouncedInput
                  value={filters.passengerName}
                  onCommit={v => onChange({ passengerName: v })}
                  placeholder={t('filterByPassengerName')}
                  label={t('filterByPassengerName')}
                />
                <DebouncedInput
                  value={filters.passportNumber}
                  onCommit={v => onChange({ passportNumber: v })}
                  placeholder={t('filterByPassportNumber')}
                  label={t('filterByPassportNumber')}
                />
              </>
            )}
          </div>
        ) : null}

        <div className={cn('gap-3 sm:grid-cols-2', open ? 'grid' : 'hidden sm:grid')} id={panelId}>
          <DatePicker
            clearable
            value={date ? fromPickerDate(date) : undefined}
            placeholder={t('selectDate')}
            onChange={d => onChange({ date: d ? toZincDateString(toPickerDate(d)) : '' })}
            data-testid="filter-date"
          />

          <Select
            value={filters.sortBy === '' ? ANY : filters.sortBy}
            onValueChange={v => onChange({ sortBy: v !== ANY && isSortBy(v) ? v : '' })}
          >
            <SelectTrigger className="h-11 w-full" aria-label={tt('sort')} data-testid="filter-sort">
              <ArrowUpDown className="size-4" aria-hidden="true" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SORT_KEYS)
                .filter(([val]) => !(maskedSearch && (val === 'PassengerName' || val === 'PassportNumber')))
                .map(([val, key]) => (
                  <SelectItem key={val || ANY} value={val === '' ? ANY : val}>
                    {t(key)}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>

          <ToggleGroup
            type="single"
            variant="outline"
            value={filters.direction}
            onValueChange={v => onChange({ direction: v === 'WToJ' || v === 'JToW' ? v : '' })}
            aria-label={tt('direction')}
            className={cn('h-11 w-full', !filters.direction && 'sm:col-span-2')}
          >
            <ToggleGroupItem value="WToJ" aria-label={t('woodlandsToJbSentral')} className="h-11 flex-1 px-2 text-sm">
              {t('woodlandsToJb')}
            </ToggleGroupItem>
            <ToggleGroupItem value="JToW" aria-label={t('jbSentralToWoodlands')} className="h-11 flex-1 px-2 text-sm">
              {t('jbToWoodlands')}
            </ToggleGroupItem>
          </ToggleGroup>

          {filters.direction ? (
            <Select
              value={filters.time === '' ? ANY : filters.time}
              onValueChange={v => onChange({ time: v === ANY ? '' : v })}
            >
              <SelectTrigger className="h-11 w-full" aria-label={t('selectTime')} data-testid="filter-time">
                <Clock className="size-4" aria-hidden="true" />
                <SelectValue placeholder={t('selectTime')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>{t('anyTime')}</SelectItem>
                {timings.map(time => (
                  <SelectItem key={time} value={time}>
                    {f.clock(time, { hourCycle: 'h12' })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>

        {isAdmin ? (
          <div className={cn('gap-3 sm:grid-cols-2', open ? 'grid' : 'hidden sm:grid')}>
            <Button
              type="button"
              variant={filters.multiSlot === 'true' ? 'default' : 'outline'}
              aria-pressed={filters.multiSlot === 'true'}
              className="h-11 justify-start"
              onClick={() => onChange({ multiSlot: filters.multiSlot === 'true' ? '' : 'true' })}
              data-testid="filter-multi-slot"
            >
              <Clock aria-hidden="true" />
              {ts('filterMulti')}
            </Button>
            <DebouncedInput
              value={filters.partyId}
              onCommit={v => onChange({ partyId: v.trim() })}
              placeholder={ts('filterParty')}
              label={ts('filterParty')}
            />
          </div>
        ) : null}

        {isAdmin ? <p className="text-muted-foreground hidden text-sm sm:block">{t('queueHint')}</p> : null}

        {active > 0 ? (
          <div className="flex items-center justify-between gap-3 border-t pt-3">
            <span className="text-muted-foreground text-sm">{tt('active', { count: active })}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9"
              loading={pending}
              loadingLabel={tb('clearing')}
              onClick={onClear}
              data-testid="clear-filters"
            >
              <FilterX aria-hidden="true" />
              {tt('clear')}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
