import { CalendarDate } from '@internationalized/date';
import type { MilestonePrincipalRes } from '@/lib/api/core/data-contracts';
import { parseTravelDate } from './travel-stats';
import { BUCKETS, DAYS, DELIVERY_CUTOFFS, DEMAND_BUCKETS, DIRECTIONS } from './stats';

export const STATS_TABS = ['overview', 'matrix', 'leadTime', 'demand', 'delivery', 'travelDay'];
export const wireDate = (d: { year: number; month: number; day: number }) =>
  `${String(d.day).padStart(2, '0')}-${String(d.month).padStart(2, '0')}-${d.year}`;
export function validDate(raw: string | null | undefined): string {
  return parseTravelDate(raw) ? raw! : '';
}
export function isoDate(raw: string): string {
  const d = parseTravelDate(raw);
  return d ? d.toISOString().slice(0, 10) : '';
}
export function fromIso(raw: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  return m ? validDate(`${m[3]}-${m[2]}-${m[1]}`) : '';
}
export function defaultStart(milestones: MilestonePrincipalRes[], today: CalendarDate): string {
  return (
    milestones
      .map(m => m.date)
      .filter(d => validDate(d) && isoDate(d) <= today.toString())
      .sort((a, b) => isoDate(b).localeCompare(isoDate(a)))[0] ?? wireDate(today.subtract({ days: 90 }))
  );
}
export function statsQuery(q: URLSearchParams, defaults: { from: string; to: string }) {
  const pick = (name: string, values: readonly string[], fallback = '') =>
    values.includes(q.get(name) ?? '') ? q.get(name)! : fallback;
  const tm = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(q.get('time') ?? '');
  return {
    tab: q.get('tab') === 'queueDepth' ? 'demand' : pick('tab', STATS_TABS, 'overview'),
    from: validDate(q.get('from')) || defaults.from,
    to: validDate(q.get('to')) || defaults.to,
    dir: pick('dir', DIRECTIONS),
    day: pick('day', DAYS),
    time: tm ? `${tm[1]}:${tm[2]}:${tm[3] ?? '00'}` : '',
    bucket: pick('bucket', BUCKETS),
    demand: pick('demand', DEMAND_BUCKETS),
    dlv: pick('dlv', DELIVERY_CUTOFFS),
    priority: pick('priority', ['priority', 'regular']),
    def: pick('def', ['refund', 'refundCancel'], 'refund'),
    mode: pick('mode', ['per', 'le', 'ge'], 'per'),
  };
}
export type StatsQuery = ReturnType<typeof statsQuery>;
export function ladderMatches(
  value: string | null | undefined,
  selected: string,
  ladder: readonly string[],
  mode: string,
): boolean {
  if (mode === 'per') return value === selected;
  const i = ladder.indexOf(value ?? '');
  return i >= 0 && (mode === 'ge' ? i >= ladder.indexOf(selected) : i <= ladder.indexOf(selected));
}
