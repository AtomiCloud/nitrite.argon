'use client';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { dayIso, isoDay } from './query';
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
  return (
    <div className="flex flex-wrap gap-3">
      <label className="grid min-w-0 flex-1 gap-1 text-sm sm:flex-none">
        {t('after')}
        <input
          className="bg-background focus-visible:ring-ring h-11 min-w-0 rounded-lg border px-3 focus-visible:ring-2"
          type="date"
          value={dayIso(from)}
          max={dayIso(to)}
          onChange={e => {
            if (e.target.value) onChange(isoDay(e.target.value), to);
          }}
        />
      </label>
      <label className="grid min-w-0 flex-1 gap-1 text-sm sm:flex-none">
        {t('before')}
        <input
          className="bg-background focus-visible:ring-ring h-11 min-w-0 rounded-lg border px-3 focus-visible:ring-2"
          type="date"
          value={dayIso(to)}
          min={dayIso(from)}
          onChange={e => {
            if (e.target.value) onChange(from, isoDay(e.target.value));
          }}
        />
      </label>
    </div>
  );
}
export function Kpi({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="bg-card min-w-0 rounded-2xl border p-4 shadow-xs sm:p-5">
      <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
      <dd className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</dd>
    </div>
  );
}
export function InsightsLoading() {
  return (
    <div aria-busy="true" className="mx-auto grid max-w-7xl gap-6 p-4 py-8">
      <Skeleton className="h-10 w-52" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1, 2, 3, 4].map(i => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
