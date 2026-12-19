'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { RetryProblem as ProblemState } from './ui';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { callApi, type ApiResult } from '@/lib/api/problem';
import type { BookingStatRes, TravelAnalysisBucketRes } from '@/lib/api/core/data-contracts';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { formatCalendarDate, formatNumber } from '@/lib/i18n/format';
import { calendarDateForDisplay, parseZincDate } from '@/lib/time/singapore';
import type { loadStats } from './load';
import {
  BUCKETS,
  DAYS,
  DELIVERY_BUCKETS,
  DELIVERY_CUTOFFS,
  DEMAND_BUCKETS,
  DIRECTIONS,
  DIR_DOT,
  DIR_TINT,
  aggregate,
  rateOf,
  rateClass,
  rateText,
  toStatRow,
} from './stats';
import { QUARTERS, pivotTravelAnalysis, cellCount, rowTotal } from './travel-stats';
import { STATS_TABS, statsQuery, ladderMatches, validDate, type StatsQuery } from './query';
import { DateField } from '../date-field';
import { Filter, Section, StatTable } from './ui';
import { Milestones } from './milestones';

export function StatsView({ data }: { data: Awaited<ReturnType<typeof loadStats>> }) {
  const t = useTranslations('stats');
  const a = useTranslations('actions');
  const tb = useTranslations('busy');
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const params = useSearchParams();
  const [defaults] = useState(data.defaults);
  const s = statsQuery(new URLSearchParams(params.toString()), defaults);
  const [settledRange, setSettledRange] = useState('');
  const [result, setResult] = useState<ApiResult<BookingStatRes[]> | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [travelRange, setTravelRange] = useState(data.travelDefaults);
  const [travel, setTravel] = useState<ApiResult<TravelAnalysisBucketRes[]> | null>(null);
  const [travelLoading, setTravelLoading] = useState(true);
  const [travelRevision, setTravelRevision] = useState(0);
  const [statsSettled, setStatsSettled] = useState(false);
  function change(patch: Partial<StatsQuery>, push = false) {
    const next = { ...s, ...patch };
    const omitted = { ...statsQuery(new URLSearchParams(), defaults) };
    const q = new URLSearchParams();
    for (const [key, value] of Object.entries(next))
      if (value && value !== omitted[key as keyof StatsQuery]) q.set(key, value);
    router[push ? 'push' : 'replace'](`/stats${q.size ? `?${q}` : ''}`, { scroll: false });
  }
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const r = await callApi(
        () => browserApi().vBookingStatsDetail('1', { after: s.from, before: s.to }),
        t('loadError'),
      );
      if (active) {
        setResult(r);
        setSettledRange(`${s.from}|${s.to}`);
        setLoading(false);
        setReloading(false);
        setStatsSettled(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [s.from, s.to, revision, t]);
  useEffect(() => {
    if (!statsSettled) return;
    let active = true;
    async function load() {
      setTravelLoading(true);
      const r = await callApi(
        () => browserApi().vBookingAnalysisTravelDetail('1', { After: travelRange.from, Before: travelRange.to }),
        t('travelDate.loadError'),
      );
      if (active) {
        setTravel(r);
        setTravelLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [statsSettled, travelRange.from, travelRange.to, travelRevision, t]);
  const rows = result?.ok ? result.data : [];
  const times = [...new Set(rows.filter(r => !s.dir || r.direction === s.dir).map(r => r.time ?? ''))]
    .filter(Boolean)
    .sort();
  // Only judge a URL-seeded time against settled rows from this range.
  useEffect(() => {
    if (!loading && settledRange === `${s.from}|${s.to}` && rows.length && s.time && !times.includes(s.time)) {
      const q = new URLSearchParams(params.toString());
      q.delete('time');
      router.replace(`/stats${q.size ? `?${q}` : ''}`, { scroll: false });
    }
  }, [loading, settledRange, rows, s.time, s.dir, s.from, s.to, params, router]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = rows.filter(
    r =>
      (!s.day || r.dayOfWeek === s.day) &&
      (!s.dir || r.direction === s.dir) &&
      (!s.time || r.time === s.time) &&
      (!s.priority || (s.priority === 'priority' ? r.priority : !r.priority)) &&
      (!s.bucket || ladderMatches(r.bucket, s.bucket, BUCKETS, s.mode)) &&
      (!s.demand || ladderMatches(r.demandBucket, s.demand, DEMAND_BUCKETS, s.mode)),
  );
  const summary = aggregate(filtered, s.dlv);
  const opt = (values: readonly string[], label: (v: string) => string = v => v) =>
    values.map(value => ({ value, label: label(value) }));
  const bucketLabel = (bk: string) =>
    s.mode === 'per' ? bk : t(s.mode === 'le' ? 'bucketMode.upTo' : 'bucketMode.atLeast', { bucket: bk });
  const dayRows = DAYS.filter(d => filtered.some(r => r.dayOfWeek === d)).map(d =>
    toStatRow(
      d,
      t(`daysShort.${d.toLowerCase()}`),
      '',
      filtered.filter(r => r.dayOfWeek === d),
      s.def,
      s.dlv,
    ),
  );
  const timeRows = [...new Set(filtered.map(r => `${r.direction ?? ''}|${r.time ?? ''}`))].sort().map(k => {
    const [dir, tm] = k.split('|');
    return toStatRow(
      k,
      tm.slice(0, 5) || '—',
      dir,
      filtered.filter(r => (r.direction ?? '') === dir && (r.time ?? '') === tm),
      s.def,
      s.dlv,
    );
  });
  const leadRows = BUCKETS.filter(bk => filtered.some(r => r.bucket === bk)).map(bk =>
    toStatRow(
      bk,
      bucketLabel(bk),
      '',
      filtered.filter(r => ladderMatches(r.bucket, bk, BUCKETS, s.mode)),
      s.def,
      s.dlv,
    ),
  );
  const demandRows = DEMAND_BUCKETS.filter(db => filtered.some(r => r.demandBucket === db)).map(db =>
    toStatRow(
      db,
      db,
      '',
      filtered.filter(r => r.demandBucket === db),
      s.def,
      s.dlv,
    ),
  );
  const delivered = filtered.filter(r => r.deliveryBucket != null).reduce((sum, r) => sum + r.completed, 0);
  const deliveryRows = DELIVERY_BUCKETS.filter(b => filtered.some(r => r.deliveryBucket === b)).map(b => {
    const count = filtered
      .filter(r => r.deliveryBucket != null && ladderMatches(r.deliveryBucket, b, DELIVERY_BUCKETS, s.mode))
      .reduce((sum, r) => sum + r.completed, 0);
    return { key: b, label: bucketLabel(b), count, share: delivered ? (count / delivered) * 100 : null };
  });
  const matrixTimes = [...new Set(filtered.map(r => r.time ?? ''))].filter(Boolean).sort();
  const matrixDays = DAYS.filter(d => filtered.some(r => r.dayOfWeek === d));
  const travelRows = travel?.ok ? pivotTravelAnalysis(travel.data) : [];
  const travelTableRows = travelRows.length
    ? [
        ...travelRows,
        {
          date: t('travelDate.table.total'),
          isoDate: 'total',
          byDirection: Object.fromEntries(
            DIRECTIONS.map(direction => [
              direction,
              Object.fromEntries(
                QUARTERS.map(quarter => [
                  quarter,
                  travelRows.reduce((sum, row) => sum + cellCount(row, direction, quarter), 0),
                ]),
              ),
            ]),
          ),
          total: travelRows.reduce((sum, row) => sum + rowTotal(row, ''), 0),
        },
      ]
    : [];
  return (
    <PageContainer wide>
      <PageHeader
        title={t('title')}
        description={t('range.hint')}
        actions={
          <>
            <Button
              className="min-h-11"
              variant="outline"
              onClick={() => {
                setReloading(true);
                setRevision(r => r + 1);
              }}
              disabled={loading}
              loading={reloading}
              loadingLabel={tb('refreshing')}
            >
              {t('reload')}
            </Button>
            <Milestones rows={data.milestones} today={data.defaults.to} />
          </>
        }
      />
      <div className="surface p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DateField label={t('range.after')} value={s.from} onChange={from => change({ from })} />
          <DateField label={t('range.before')} value={s.to} onChange={to => change({ to })} />
          <div className="sm:col-span-2 lg:col-span-1">
            <Filter
              label={t('milestone.select')}
              value={data.milestones.find(m => m.date === s.from)?.id ?? ''}
              all={t('filters.all')}
              options={data.milestones.map(m => ({ value: m.id, label: `${m.label} · ${m.date}` }))}
              onChange={id => {
                const m = data.milestones.find(m => m.id === id);
                if (m) change({ from: m.date });
              }}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <Filter
              label={t('filters.direction')}
              value={s.dir}
              all={t('filters.all')}
              options={opt(DIRECTIONS, d => t(`dir.${d.toLowerCase()}`))}
              onChange={dir => change({ dir })}
            />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-3 lg:grid-cols-7">
          {(
            [
              ['day', t('filters.day'), opt(DAYS, d => t(`days.${d.toLowerCase()}`))],
              ['time', t('filters.time'), opt(times, d => d.slice(0, 5))],
              [
                'bucket',
                t('filters.bucket'),
                opt(
                  BUCKETS.filter(b => rows.some(r => r.bucket === b)),
                  bucketLabel,
                ),
              ],
              [
                'demand',
                t('filters.demand'),
                opt(
                  DEMAND_BUCKETS.filter(b => rows.some(r => r.demandBucket === b)),
                  bucketLabel,
                ),
              ],
              ['priority', t('filters.priority'), opt(['priority', 'regular'], p => t(`priority.${p}`))],
              [
                'dlv',
                t('deliveryCutoff.placeholder'),
                opt(DELIVERY_CUTOFFS, b => t('deliveryCutoff.optionLabel', { bucket: b })),
              ],
            ] as const
          ).map(([key, label, options]) => (
            <Filter
              key={key}
              label={label}
              value={s[key]}
              all={t('filters.all')}
              options={options}
              onChange={v => change({ [key]: v })}
            />
          ))}
        </div>
        <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2">
          <Filter
            label={t('table.rate')}
            value={s.def}
            options={opt(['refund', 'refundCancel'], d =>
              t(`definition.${d === 'refund' ? 'refundOnly' : 'refundCancel'}`),
            )}
            onChange={def => change({ def })}
          />
          <Filter
            label={t('filters.bucket')}
            value={s.mode}
            options={opt(['per', 'le', 'ge'], d =>
              t(`bucketMode.${d === 'per' ? 'per' : d === 'le' ? 'cumulativeLe' : 'cumulativeGe'}`),
            )}
            onChange={mode => change({ mode })}
          />
        </div>
        {s.dlv && <p className="text-muted-foreground mt-3 text-xs">{t('deliveryCutoff.info')}</p>}
      </div>
      <div className="text-muted-foreground flex flex-wrap gap-4 text-xs">
        {DIRECTIONS.map(d => (
          <span key={d} className="flex items-center gap-2">
            <i className={`size-2 rounded-full ${DIR_DOT[d]}`} />
            {t(`dir.${d.toLowerCase()}`)}
          </span>
        ))}
      </div>
      <nav aria-label={t('title')} className="flex flex-wrap gap-1 border-b pb-2">
        {STATS_TABS.map(tab => (
          <Button
            className="min-h-11"
            key={tab}
            variant={s.tab === tab ? 'default' : 'ghost'}
            aria-current={s.tab === tab ? 'page' : undefined}
            onClick={() => change({ tab }, true)}
          >
            {t(`tabs.${tab}`)}
          </Button>
        ))}
      </nav>
      {loading && (
        <p role="status" className="text-muted-foreground text-sm">
          {a('loading')}
        </p>
      )}
      {result && !result.ok && s.tab !== 'travelDay' ? (
        <ProblemState problem={result.problem} retry={() => setRevision(r => r + 1)} pending={loading} />
      ) : s.tab === 'travelDay' ? (
        <Section title={t('travelDate.title')} description={t('travelDate.description')}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DateField
              label={t('travelDate.range.after')}
              value={travelRange.from}
              onChange={from => setTravelRange(r => ({ ...r, from }))}
            />
            <DateField
              label={t('travelDate.range.before')}
              value={travelRange.to}
              onChange={to => setTravelRange(r => ({ ...r, to }))}
            />
          </div>
          {travel && !travel.ok ? (
            travel.problem.status === 404 ? (
              <EmptyState title={t('travelDate.unsupported')} />
            ) : (
              <ProblemState
                problem={travel.problem}
                retry={() => setTravelRevision(r => r + 1)}
                pending={travelLoading}
              />
            )
          ) : travelLoading ? (
            <p role="status">{a('loading')}</p>
          ) : (
            <DataTable
              rows={travelTableRows}
              rowKey={r => r.isoDate}
              empty={<EmptyState title={t('travelDate.empty')} />}
              columns={[
                {
                  key: 'date',
                  header: t('travelDate.table.date'),
                  cell: r => (
                    <span className={r.isoDate === 'total' ? 'font-semibold' : undefined}>
                      {validDate(r.date)
                        ? formatCalendarDate(calendarDateForDisplay(parseZincDate(r.date)), locale, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : r.date}
                    </span>
                  ),
                },
                ...QUARTERS.map(q => ({
                  key: `${q}`,
                  header: t(`travelDate.table.q${q}`),
                  cell: (r: (typeof travelRows)[number]) => (
                    <span className={r.isoDate === 'total' ? 'font-semibold' : undefined}>
                      {cellCount(r, 'WToJ', q) + cellCount(r, 'JToW', q)}
                    </span>
                  ),
                  align: 'right' as const,
                })),
                {
                  key: 'total',
                  header: t('travelDate.table.total'),
                  cell: r => <strong>{rowTotal(r, '')}</strong>,
                  align: 'right',
                },
              ]}
            />
          )}
        </Section>
      ) : (
        <div aria-busy={loading} className={loading ? 'space-y-6 opacity-60' : 'space-y-6'}>
          {s.tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: t('summary.total'), value: summary.total, base: '' },
                  ...(['refund', 'refundCancel'] as const).map(def => ({
                    label: t(`summary.${def === 'refund' ? 'successRefundOnly' : 'successRefundCancel'}`),
                    value: rateText(rateOf(summary, def), locale),
                    base: `${summary.timely}/${summary.completed + summary.refunded + (def === 'refundCancel' ? summary.cancelled : 0)}`,
                  })),
                ].map(k => (
                  <div key={k.label} className="surface p-5">
                    <p className="text-muted-foreground text-xs">{k.label}</p>
                    <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{k.value}</p>
                    <p className="text-muted-foreground mt-1 text-xs">{k.base}</p>
                  </div>
                ))}
              </div>
              <div className="grid gap-6 xl:grid-cols-2">
                <StatTable title={t('table.byDay')} rows={dayRows} locale={locale} />
                <StatTable title={t('table.byTime')} rows={timeRows} locale={locale} />
              </div>
            </>
          )}
          {s.tab === 'leadTime' && <StatTable title={t('table.byBucket')} rows={leadRows} locale={locale} />}
          {s.tab === 'demand' && <StatTable title={t('queue.title')} rows={demandRows} locale={locale} />}
          {s.tab === 'delivery' && (
            <Section title={t('delivery.title')} description={t('delivery.info')}>
              <DataTable
                rows={deliveryRows}
                rowKey={r => r.key}
                empty={<EmptyState title={t('empty')} />}
                columns={[
                  { key: 'bucket', header: t('delivery.bucket'), cell: r => r.label },
                  { key: 'count', header: t('delivery.completed'), cell: r => formatNumber(r.count, locale) },
                  {
                    key: 'share',
                    header: t('delivery.share'),
                    cell: r => (
                      <div className="flex items-center justify-end gap-2 tabular-nums">
                        <span>{rateText(r.share, locale)}</span>
                        <div className="bg-muted h-1.5 w-16 overflow-hidden rounded">
                          <div className="bg-primary/60 h-full" style={{ width: `${r.share ?? 0}%` }} />
                        </div>
                        <span className="text-muted-foreground text-xs">
                          {formatNumber(r.count, locale)}/{formatNumber(delivered, locale)}
                        </span>
                      </div>
                    ),
                  },
                ]}
              />
            </Section>
          )}
          {s.tab === 'matrix' && (
            <>
              <Section title={t('matrix.title')} description={t('matrix.description')}>
                {!filtered.length ? (
                  <EmptyState title={t('empty')} />
                ) : (
                  <div className="overflow-x-auto rounded-2xl border">
                    <table className="w-full text-center text-xs tabular-nums">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-3 text-left">{t('matrix.time')}</th>
                          {matrixDays.map(d => (
                            <th className="p-3" key={d}>
                              {t(`daysShort.${d.toLowerCase()}`)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {matrixTimes.map(tm => (
                          <tr
                            key={tm}
                            className={`border-t ${DIR_TINT[rows.find(r => r.time === tm)?.direction ?? ''] ?? ''}`}
                          >
                            <th className="p-3 text-left">{tm.slice(0, 5)}</th>
                            {matrixDays.map(d => {
                              const agg = aggregate(
                                filtered.filter(r => r.time === tm && r.dayOfWeek === d),
                                s.dlv,
                              );
                              const rate = rateOf(agg, s.def);
                              return (
                                <td key={d} className="p-3">
                                  <span className={`font-semibold ${rateClass(rate)}`}>{rateText(rate, locale)}</span>
                                  <div className="text-muted-foreground text-[10px]">{agg.total}</div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {!!filtered.length && (
                  <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="font-medium text-green-600 dark:text-green-400">≥80%</span>
                    <span className="font-medium text-amber-600 dark:text-amber-400">50–79%</span>
                    <span className="font-medium text-red-600 dark:text-red-400">&lt;50%</span>
                    <span>{t('matrix.rateLegend')}</span>
                  </div>
                )}
              </Section>
              <div className="grid gap-6 xl:grid-cols-2">
                <StatTable title={t('table.byDay')} rows={dayRows} locale={locale} />
                <StatTable title={t('table.byTime')} rows={timeRows} locale={locale} />
              </div>
            </>
          )}
        </div>
      )}
    </PageContainer>
  );
}
