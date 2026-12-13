'use client';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { Button } from '@/components/ui/button';
import { problemMessage, type ProblemDetails } from '@/lib/api/problem';
import { barClass, rateClass, rateText, DIR_TINT, type StatRow } from './stats';
import { fromIso, isoDate } from './query';
import type { SupportedLocale } from '@/lib/i18n/resolve';

export function RetryProblem({ problem, retry }: { problem: ProblemDetails; retry: () => void }) {
  const t = useTranslations('actions');
  return (
    <div
      role="alert"
      className="border-destructive/30 bg-destructive/5 flex flex-col items-start gap-3 rounded-2xl border p-5"
    >
      <p className="font-medium">{problem.title}</p>
      <p className="text-muted-foreground text-sm">{problemMessage(problem)}</p>
      <Button className="min-h-11" variant="outline" onClick={retry}>
        {t('retry')}
      </Button>
    </div>
  );
}

export function Filter({
  label,
  value,
  options,
  onChange,
  all,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  all?: string;
}) {
  return (
    <label className="text-muted-foreground flex min-w-0 flex-col gap-1.5 text-xs font-medium">
      {label}
      <select
        aria-label={label}
        className="bg-background text-foreground focus-visible:outline-ring h-11 min-h-11 min-w-0 rounded-lg border px-3 text-sm shadow-xs"
        value={value}
        onChange={e => onChange(e.target.value)}
      >
        {all !== undefined && <option value="">{all}</option>}
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="text-muted-foreground flex min-w-0 flex-col gap-1.5 text-xs font-medium">
      {label}
      <Input
        className="min-h-11"
        aria-label={label}
        type="date"
        value={isoDate(value)}
        onChange={e => {
          const d = fromIso(e.target.value);
          if (d) onChange(d);
        }}
      />
    </label>
  );
}
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-muted-foreground mt-1 max-w-4xl text-sm">{description}</p>}
      </div>
      {children}
    </section>
  );
}
export function StatTable({ title, rows, locale }: { title: string; rows: StatRow[]; locale: SupportedLocale }) {
  const t = useTranslations('stats');
  return (
    <Section title={title}>
      <DataTable
        rows={rows}
        rowKey={r => r.key}
        caption={title}
        empty={<EmptyState title={t('empty')} />}
        columns={[
          {
            key: 'label',
            header: t('table.group'),
            cell: r => <span className={`rounded px-2 py-1 ${DIR_TINT[r.dir] ?? ''}`}>{r.label}</span>,
          },
          { key: 'total', header: t('table.total'), align: 'right', cell: r => r.total },
          {
            key: 'rate',
            header: t('table.rate'),
            align: 'right',
            cell: r => (
              <div className="ml-auto w-32 space-y-1">
                <span className={`font-semibold tabular-nums ${rateClass(r.rate)}`}>{rateText(r.rate, locale)}</span>
                <span className="text-muted-foreground ml-2 text-xs">
                  {r.num}/{r.den}
                </span>
                <div className="bg-muted h-1 overflow-hidden rounded">
                  <div className={`h-full ${barClass(r.rate ?? 0)}`} style={{ width: `${r.rate ?? 0}%` }} />
                </div>
              </div>
            ),
          },
        ]}
      />
    </Section>
  );
}
