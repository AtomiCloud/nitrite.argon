'use client';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { DateField } from './date-field';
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
      <DateField
        className="flex-1 sm:flex-none"
        label={t('after')}
        value={from}
        max={to}
        onChange={day => onChange(day, to)}
      />
      <DateField
        className="flex-1 sm:flex-none"
        label={t('before')}
        value={to}
        min={from}
        onChange={day => onChange(from, day)}
      />
    </div>
  );
}
export function Kpi({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="surface min-w-0 p-4 sm:p-5">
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
