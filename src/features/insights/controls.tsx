'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { LoadingSeal } from '@/components/brand/loading-seal';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormat } from '@/hooks/use-format';
import { parseZincDay } from '@/lib/time/date-picker';
import { DateField } from './date-field';

/**
 * The From / To pair: each field is 13.5rem so "30 November 2026" (the longest date in any locale we ship) never
 * truncates at 1440px. One column on phones.
 */
export const RANGE_GRID = 'grid gap-3 sm:grid-cols-[repeat(2,13.5rem)]';

/**
 * Removing a chip changes the URL and the page remounts (its key is the range), so the focused chip is gone and
 * keyboard focus would fall to <body>. The chip leaves a note here; the From / To fields pick it up on the next
 * mount and take focus: a persistent filter control, never <body>.
 */
const REFOCUS_KEY = 'insights:refocus-range';
function markRefocus() {
  try {
    sessionStorage.setItem(REFOCUS_KEY, '1');
  } catch {
    // storage blocked: focus simply is not restored
  }
}
/** Ref for the element that holds the From / To triggers: it focuses its first button after a chip removal. */
export function useRefocusRange<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    try {
      if (sessionStorage.getItem(REFOCUS_KEY) !== '1') return;
      sessionStorage.removeItem(REFOCUS_KEY);
    } catch {
      return;
    }
    ref.current?.querySelector<HTMLElement>('button')?.focus();
  }, []);
  return ref;
}
export function RangeFields({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const t = useTranslations('pnl.range');
  const ref = useRefocusRange<HTMLDivElement>();
  return (
    <div ref={ref} className={`w-full sm:w-auto ${RANGE_GRID}`}>
      <DateField label={t('after')} value={from} max={to} onChange={day => onChange(day, to)} />
      <DateField label={t('before')} value={to} min={from} onChange={day => onChange(from, day)} />
    </div>
  );
}
export function Kpi({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    // the figure scales with its card, so "SGD 1,000.00" fits half a 320px phone and still reads big on a desktop
    <div className="surface @container min-w-0 p-4 sm:p-5">
      <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
      <dd className="mt-2 text-[clamp(1rem,15cqi,1.875rem)] font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}
export function InsightsLoading() {
  return (
    <div className="mx-auto grid min-h-dvh max-w-7xl content-start gap-6 p-4 py-8">
      <Skeleton className="h-10 w-52" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1, 2, 3, 4].map(i => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
      <LoadingSeal />
    </div>
  );
}

export interface FilterChip {
  key: string;
  /** what the chip says, e.g. "1 Nov 2026 – 30 Nov 2026" */
  label: string;
  onRemove: () => void;
}

/** "1 Nov 2026 – 30 Nov 2026" for a pair of dd-MM-yyyy wire days (short, so it is one line on a phone). */
export function useRangeLabel() {
  const f = useFormat();
  const t = useTranslations('insightsUi.filters');
  return (from: string, to: string) => {
    const day = (wire: string) => {
      const d = parseZincDay(wire);
      return d
        ? f.calendarDate(new Date(d.year, d.month - 1, d.day), { day: 'numeric', month: 'short', year: 'numeric' })
        : wire;
    };
    return t('range', { from: day(from), to: day(to) });
  };
}

/**
 * The filters that are on, as removable chips above the table (Mercury "Money out ×"), plus a "Reset filters" link
 * once two or more are on. Renders nothing when nothing is filtered. Each chip is a 44px target on a phone: the chip
 * is 32px, the button reaches 6px past it.
 */
export function ActiveFilters({ chips, onReset }: { chips: FilterChip[]; onReset: () => void }) {
  const t = useTranslations('insightsUi.filters');
  if (chips.length === 0) return null;
  return (
    <div
      role="group"
      aria-label={t('label')}
      data-testid="active-filters"
      className="flex flex-wrap items-center gap-2"
    >
      {chips.map(c => (
        <button
          key={c.key}
          type="button"
          data-testid="filter-chip"
          aria-label={t('remove', { label: c.label })}
          onClick={() => {
            markRefocus();
            c.onRemove();
          }}
          className="bg-secondary text-foreground hover:bg-accent focus-visible:outline-ink relative inline-flex h-8 items-center gap-1.5 rounded-full pr-2 pl-3 text-sm font-semibold transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span className="tabular">{c.label}</span>
          <X className="text-muted-foreground size-4" aria-hidden="true" />
        </button>
      ))}
      {chips.length > 1 ? (
        <button
          type="button"
          onClick={() => {
            markRefocus();
            onReset();
          }}
          className="text-muted-foreground hover:text-foreground focus-visible:outline-ink min-h-11 rounded-md px-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t('reset')}
        </button>
      ) : null}
    </div>
  );
}
