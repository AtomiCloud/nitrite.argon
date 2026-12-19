'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage } from '@/lib/api/problem';
import { formatMoney, formatNumber, formatDateTime } from '@/lib/i18n/format';
import { formatSignedMoney } from '@/components/data/money-format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { HistoryNote } from '../history-note';
import { Kpi } from '../controls';
import { DateField } from '../date-field';
import { Filter, RetryProblem, Section } from '../stats/ui';
import { DIRECTIONS, DIR_TINT } from '../stats/stats';
import { validDate } from '../stats/query';
import {
  joinMonthlyWithdrawalCost,
  ANALYSIS_TABS,
  pickParam,
  boostSkipParam,
  daysPresent,
  groupByDay,
  sortMonthly,
  monthNet,
  rangeNet,
  PROFIT_QUARTERS,
  pivotProfitBuckets,
  cellProfit,
  cellNet,
  cellCostIncomplete,
  dayProfitNet,
  boostView,
  urlDayParam,
} from './analysis';
import { withdrawalTotals } from '../pnl/terminal';
import type { loadAnalysis } from './load';
import { FxSection } from './fx-section';
import { BOOST_LIMIT, useAnalysis } from './use-analysis';
import { WithdrawalsTable, deltaClass, monthLabel } from './withdrawals-table';

export function AnalysisView({ data }: { data: Awaited<ReturnType<typeof loadAnalysis>> }) {
  const t = useTranslations('analysis');
  const st = useTranslations('stats');
  const a = useTranslations('actions');
  const f = useTranslations('fields');
  const p = useTranslations('pnl');
  const tb = useTranslations('busy');
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const params = useSearchParams();
  const [rangeDefaults] = useState(data.defaults);
  const from = validDate(params.get('from')) || rangeDefaults.from;
  const to = validDate(params.get('to')) || rangeDefaults.to;
  const tab = pickParam(params.get('tab'), ANALYSIS_TABS) || 'overview';
  const dir = pickParam(params.get('dir'), DIRECTIONS);
  const pickedDay = urlDayParam(params.get('day'));
  const skip = boostSkipParam(params.get('boost'), BOOST_LIMIT);
  const [revision, setRevision] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [reloading, setReloading] = useState(false);
  const state = useAnalysis(from, to, skip, revision);
  // the Reload spinner lasts until the reload it started has settled
  if (reloading && !state.loading) setReloading(false);
  function change(patch: Record<string, string>, push = false) {
    const values: Record<string, string> = {
      from,
      to,
      tab,
      dir,
      day: pickedDay,
      boost: skip ? String(skip / BOOST_LIMIT + 1) : '',
      ...patch,
    };
    if ('from' in patch || 'to' in patch) values.boost = '';
    const defaults: Record<string, string> = { ...rangeDefaults, tab: 'overview' };
    const q = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) if (value && value !== defaults[key]) q.set(key, value);
    router[push ? 'push' : 'replace'](`/analysis${q.size ? `?${q}` : ''}`, { scroll: false });
  }
  async function sync() {
    if (syncing) return;
    setSyncing(true);
    const result = await callApi(
      () => browserApi().vPaymentGatewayFeesSyncCreate('1', { After: from, Before: to }),
      t('monthly.syncError'),
    );
    if (result.ok) {
      toast.success(t('monthly.syncSuccess', { synced: result.data.synced, missing: result.data.missing.length }));
      if (result.data.hasMore) toast.info(t('monthly.syncHasMore'));
      setRevision(r => r + 1);
      router.refresh();
    } else toast.error(problemMessage(result.problem));
    setSyncing(false);
  }
  async function copyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      toast.success(t('captured.copied'));
    } catch {
      toast.error(t('captured.loadError'));
    }
  }
  const money = (n: number) => formatSignedMoney(n, locale);
  const number = (n: number) => formatNumber(n, locale);
  const shortId = (id: string) => (id.length <= 15 ? id : `${id.slice(0, 10)}…${id.slice(-4)}`);
  const analysis = state.primary?.result.ok ? state.primary.result.data : null;
  const summary = analysis?.summary;
  const dirRows = (analysis?.rows ?? []).filter(r => !dir || r.direction === dir);
  const days = daysPresent(dirRows);
  const effectiveDay = days.includes(pickedDay) ? pickedDay : (days[0] ?? '');
  const dayGroup = groupByDay(dirRows.filter(r => r.date === effectiveDay))[0];
  const monthly = sortMonthly(analysis?.monthly ?? []);
  const wdRows = state.withdrawals?.ok && !state.withdrawalLoading ? state.withdrawals.data : null;
  const wdMap = wdRows ? joinMonthlyWithdrawalCost(wdRows) : null;
  const wdTotal = wdRows ? withdrawalTotals(wdRows) : null;
  const profitRows = state.profit?.ok ? pivotProfitBuckets(state.profit.data) : [];
  const boosts = state.boosts?.ok ? state.boosts.data : null;
  const visibleBoosts = (boosts?.items ?? []).filter(r => !dir || r.direction === dir);
  const components = [...(analysis?.components ?? [])].sort((a, b) => b.totalDelta - a.totalDelta);
  const directionLabel = (direction: string) => st(`dir.${direction.toLowerCase()}`);
  function stepDay(delta: number) {
    const i = days.indexOf(effectiveDay) - delta;
    if (i >= 0 && i < days.length) change({ day: days[i] });
  }
  const dayIndex = days.indexOf(effectiveDay);
  return (
    <PageContainer wide>
      <PageHeader
        title={t('title')}
        description={t('range.hint')}
        actions={
          <Button
            className="min-h-11"
            variant="outline"
            disabled={state.loading && tab !== 'costs'}
            loading={tab === 'costs' ? refreshing : reloading}
            loadingLabel={tb('refreshing')}
            onClick={() => {
              if (tab === 'costs') startRefresh(() => router.refresh());
              else {
                setReloading(true);
                setRevision(r => r + 1);
              }
            }}
          >
            {t('reload')}
          </Button>
        }
      />
      <div className="surface grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 sm:p-5">
        <DateField label={t('range.after')} value={from} onChange={from => change({ from })} />
        <DateField label={t('range.before')} value={to} onChange={to => change({ to })} />
        <div className="col-span-2 sm:col-span-1">
          <Filter
            label={t('filters.direction')}
            value={dir}
            all={t('filters.all')}
            options={DIRECTIONS.map(value => ({ value, label: directionLabel(value) }))}
            onChange={dir => change({ dir })}
          />
        </div>
      </div>
      <HistoryNote from={from} />
      <nav aria-label={t('title')} className="flex flex-wrap gap-1 border-b pb-2">
        {ANALYSIS_TABS.map(value => (
          <Button
            className="min-h-11"
            key={value}
            variant={tab === value ? 'default' : 'ghost'}
            aria-current={tab === value ? 'page' : undefined}
            onClick={() => change({ tab: value }, true)}
          >
            {t(`tabs.${value === 'byday' ? 'byDay' : value}`)}
          </Button>
        ))}
      </nav>
      {tab === 'costs' ? (
        <FxSection result={data.fx} />
      ) : state.loading ? (
        <p role="status" className="text-muted-foreground py-10 text-sm">
          {a('loading')}
        </p>
      ) : state.primary && !state.primary.result.ok ? (
        <RetryProblem problem={state.primary.result.problem} retry={() => setRevision(r => r + 1)} />
      ) : (
        <>
          {tab === 'overview' && summary && (
            <>
              <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi label={t('summary.totalTickets')} value={number(summary.totalTickets)} />
                <Kpi label={t('summary.totalGross')} value={money(summary.totalGross)} />
                <Kpi label={t('summary.ktmbCost')} value={money(summary.totalKtmbCost ?? 0)} />
                <Kpi
                  label={t('summary.net')}
                  value={<span className={deltaClass(rangeNet(summary))}>{money(rangeNet(summary))}</span>}
                />
                <Kpi
                  label={t('summary.gatewayFees')}
                  value={money((summary.gatewayFees?.payments ?? 0) + (summary.gatewayFees?.payouts ?? 0))}
                />
                <Kpi label={t('summary.deposits')} value={money(summary.deposits.captured)} />
                <Kpi
                  label={t('overview.wdCostTitle')}
                  value={wdTotal ? <span className={deltaClass(-wdTotal.netLoss)}>{money(wdTotal.netLoss)}</span> : '—'}
                />
                <div className="surface min-w-0 p-4 sm:p-5">
                  <dt className="text-muted-foreground text-xs font-medium">{t('summary.internalFees')}</dt>
                  <dd className="mt-2 space-y-1 text-xs">
                    {(['deposit', 'withdrawal', 'priority', 'termination'] as const).map(kind => (
                      <div key={kind} className="flex justify-between gap-2">
                        <span>{t(`summary.fee${kind[0].toUpperCase()}${kind.slice(1)}`)}</span>
                        <span className="tabular-nums">{money(summary.internalFees[kind])}</span>
                      </div>
                    ))}
                  </dd>
                </div>
              </dl>
              <div className="text-muted-foreground space-y-1 text-xs">
                <p>{t('grossNote')}</p>
                <p>{t('summary.depositsCount', { count: number(summary.deposits.count) })}</p>
                {summary.ktmbActualCoverage && (
                  <p>
                    {t('summary.actualCoverage', {
                      n: number(summary.ktmbActualCoverage.withActual),
                      m: number(summary.ktmbActualCoverage.total),
                    })}
                  </p>
                )}
                {summary.gatewayFees && (
                  <>
                    <p>
                      {t('summary.gwPayments')}: {money(summary.gatewayFees.payments)} · {t('summary.gwPayouts')}:{' '}
                      {money(summary.gatewayFees.payouts)}
                    </p>
                    <p>
                      {t('summary.coverage', {
                        withFee: number(summary.gatewayFees.coverage.paymentsWithFee),
                        total: number(summary.gatewayFees.coverage.paymentsTotal),
                      })}
                    </p>
                  </>
                )}
                <p>{t('overview.wdCostHint')}</p>
              </div>
              <Section title={t('byDirection.title')}>
                <DataTable
                  rows={(summary.byDirection ?? []).filter(r => !dir || r.direction === dir)}
                  rowKey={r => r.direction}
                  empty={<EmptyState title={t('empty')} />}
                  columns={[
                    {
                      key: 'direction',
                      header: t('filters.direction'),
                      cell: r => (
                        <span className={`rounded px-2 py-1 ${DIR_TINT[r.direction]}`}>
                          {directionLabel(r.direction)}
                        </span>
                      ),
                    },
                    {
                      key: 'tickets',
                      header: t('byDirection.colTickets'),
                      cell: r => number(r.tickets),
                      align: 'right',
                    },
                    { key: 'gross', header: t('byDirection.colGross'), cell: r => money(r.gross), align: 'right' },
                    { key: 'cost', header: t('byDirection.colKtmb'), cell: r => money(r.ktmbCost), align: 'right' },
                  ]}
                />
              </Section>
              <Section title={t('components.title')} description={t('components.description')}>
                <DataTable
                  rows={components}
                  rowKey={r => `${r.kind}|${r.name}`}
                  empty={<EmptyState title={t('components.empty')} />}
                  columns={[
                    {
                      key: 'name',
                      header: t('components.colName'),
                      cell: r => (
                        <div className="flex flex-wrap items-center justify-end gap-2 md:justify-start">
                          <span>{r.name}</span>
                          <Badge
                            variant="outline"
                            className={
                              r.kind === 'policy' ? 'text-green-600' : r.kind === 'discount' ? 'text-red-600' : ''
                            }
                          >
                            {['policy', 'discount', 'priorityFee'].includes(r.kind)
                              ? t(`components.kind.${r.kind}`)
                              : r.kind}
                          </Badge>
                        </div>
                      ),
                    },
                    {
                      key: 'count',
                      header: t('components.colTimes'),
                      cell: r => number(r.timesApplied),
                      align: 'right',
                    },
                    {
                      key: 'delta',
                      header: t('components.colDelta'),
                      cell: r => (
                        <span className={deltaClass(r.totalDelta)}>
                          {r.totalDelta > 0 ? '+' : ''}
                          {money(r.totalDelta)}
                        </span>
                      ),
                      align: 'right',
                    },
                  ]}
                />
                {analysis?.componentsCoverage && (
                  <p className="text-muted-foreground text-xs">
                    {t('components.coverage', {
                      n: number(analysis.componentsCoverage.withBreakdown),
                      m: number(analysis.componentsCoverage.total),
                    })}
                  </p>
                )}
              </Section>
            </>
          )}
          {tab === 'monthly' && (
            <Section title={t('monthly.title')} description={t('monthly.description')}>
              <Button
                className="min-h-11"
                variant="outline"
                loading={syncing}
                loadingLabel={tb('syncing')}
                onClick={sync}
              >
                {t('monthly.sync')}
              </Button>
              <DataTable
                rows={monthly}
                rowKey={r => r.month}
                empty={<EmptyState title={t('monthly.empty')} />}
                columns={[
                  {
                    key: 'month',
                    header: t('monthly.colMonth'),
                    cell: r => (
                      <div className="space-y-2">
                        <strong>{monthLabel(r.month, locale)}</strong>
                        {r.byDirection
                          .filter(d => !dir || d.direction === dir)
                          .map(d => (
                            <div key={d.direction} className={`rounded p-2 text-xs ${DIR_TINT[d.direction]}`}>
                              <p>
                                {directionLabel(d.direction)} · {number(d.tickets)}
                              </p>
                              <p>
                                {money(d.gross)} − {money(d.ktmbCost)}
                              </p>
                            </div>
                          ))}
                      </div>
                    ),
                  },
                  { key: 'gross', header: t('monthly.colGross'), cell: r => money(r.gross), align: 'right' },
                  { key: 'cost', header: t('monthly.colKtmb'), cell: r => money(r.ktmbCost), align: 'right' },
                  {
                    key: 'payments',
                    header: t('monthly.colAwxPayments'),
                    cell: r => money(r.gatewayPaymentFees),
                    align: 'right',
                  },
                  {
                    key: 'payouts',
                    header: t('monthly.colAwxPayouts'),
                    cell: r => money(r.gatewayPayoutFees),
                    align: 'right',
                  },
                  {
                    key: 'fees',
                    header: <span title={t('monthly.internalHint')}>{t('monthly.colInternal')}</span>,
                    cell: r => money(r.internalFees),
                    align: 'right',
                  },
                  {
                    key: 'withdrawalCost',
                    header: <span title={t('monthly.wdCostHint')}>{t('monthly.colWdCost')}</span>,
                    cell: r =>
                      wdMap ? (
                        <span className={deltaClass(-(wdMap.get(r.month)?.cost ?? 0))}>
                          {money(wdMap.get(r.month)?.cost ?? 0)}
                        </span>
                      ) : (
                        '—'
                      ),
                    align: 'right',
                  },
                  {
                    key: 'withdrawalCount',
                    header: t('monthly.colWithdrawals'),
                    cell: r =>
                      wdMap
                        ? t('monthly.wdCount', {
                            count: number(wdMap.get(r.month)?.count ?? 0),
                            gross: money(wdMap.get(r.month)?.gross ?? 0),
                          })
                        : '—',
                    align: 'right',
                  },
                  {
                    key: 'net',
                    header: t('monthly.colNet'),
                    cell: r => <strong className={deltaClass(monthNet(r))}>{money(monthNet(r))}</strong>,
                    align: 'right',
                  },
                ]}
              />
              <p className="text-muted-foreground text-xs">{t('grossNote')}</p>
            </Section>
          )}
          {tab === 'byday' && (
            <Section title={t('byDay.title')} description={t('byDay.description')}>
              <div className="flex items-end gap-2">
                <Button
                  className="min-h-11"
                  variant="outline"
                  aria-label={t('byDay.prevDay')}
                  disabled={dayIndex < 0 || dayIndex >= days.length - 1}
                  onClick={() => stepDay(-1)}
                >
                  ←
                </Button>
                <div className="min-w-0 flex-1 sm:max-w-xs">
                  <Filter
                    label={t('byDay.day')}
                    value={effectiveDay}
                    options={days.map(value => ({ value, label: value }))}
                    onChange={day => change({ day })}
                  />
                </div>
                <Button
                  className="min-h-11"
                  variant="outline"
                  aria-label={t('byDay.nextDay')}
                  disabled={dayIndex <= 0}
                  onClick={() => stepDay(1)}
                >
                  →
                </Button>
              </div>
              <DataTable
                rows={
                  dayGroup
                    ? [
                        ...dayGroup.slots,
                        {
                          direction: '',
                          time: p('total'),
                          tickets: dayGroup.tickets,
                          gross: dayGroup.gross,
                          ktmbCost: dayGroup.ktmbCost,
                        },
                      ]
                    : []
                }
                rowKey={r => `${r.direction}|${r.time}`}
                empty={<EmptyState title={t('byDay.empty')} />}
                columns={[
                  {
                    key: 'time',
                    header: t('byDay.colTime'),
                    cell: r => (
                      <span className={`rounded px-2 py-1 ${DIR_TINT[r.direction] ?? ''}`}>
                        {r.direction ? r.time.slice(0, 5) : r.time}
                      </span>
                    ),
                  },
                  { key: 'tickets', header: t('byDay.colTickets'), cell: r => number(r.tickets), align: 'right' },
                  { key: 'gross', header: t('byDay.colGross'), cell: r => money(r.gross), align: 'right' },
                  { key: 'cost', header: t('byDay.colKtmb'), cell: r => money(r.ktmbCost), align: 'right' },
                  {
                    key: 'net',
                    header: t('byDay.colNet'),
                    cell: r => (
                      <strong className={deltaClass(r.gross - r.ktmbCost)}>{money(r.gross - r.ktmbCost)}</strong>
                    ),
                    align: 'right',
                  },
                ]}
              />
            </Section>
          )}
          {tab === 'profit' && (
            <Section title={t('profit.title')} description={t('profit.description')}>
              {state.profit && !state.profit.ok ? (
                <RetryProblem problem={state.profit.problem} retry={state.retryProfit} pending={state.profitLoading} />
              ) : state.profitLoading ? (
                <p role="status">{a('loading')}</p>
              ) : (
                <DataTable
                  rows={profitRows}
                  rowKey={r => r.date}
                  empty={<EmptyState title={t('profit.empty')} />}
                  columns={[
                    { key: 'date', header: t('profit.colDate'), cell: r => r.date },
                    ...PROFIT_QUARTERS.map(q => ({
                      key: `${q}`,
                      header: t(`profit.colQ${q}`),
                      align: 'right' as const,
                      cell: (r: (typeof profitRows)[number]) => {
                        const c = cellProfit(r, q);
                        return c.tickets ? (
                          <div
                            title={
                              cellCostIncomplete(c)
                                ? t('profit.cellIncomplete', {
                                    actual: number(c.withActualCost),
                                    total: number(c.tickets),
                                  })
                                : undefined
                            }
                          >
                            <span className={`font-medium ${deltaClass(cellNet(c))}`}>
                              {money(cellNet(c))}
                              {cellCostIncomplete(c) && <span className="text-amber-600">*</span>}
                            </span>
                            <p className="text-muted-foreground text-xs">
                              {number(c.tickets)} · {money(c.revenue)} · {money(c.cost)}
                            </p>
                          </div>
                        ) : (
                          '—'
                        );
                      },
                    })),
                    {
                      key: 'total',
                      header: t('profit.colTotal'),
                      cell: r => (
                        <div>
                          <strong className={deltaClass(dayProfitNet(r))}>{money(dayProfitNet(r))}</strong>
                          <p className="text-muted-foreground text-xs">
                            {number(r.tickets)} · {money(r.revenue)} · {money(r.cost)}
                          </p>
                        </div>
                      ),
                      align: 'right',
                    },
                  ]}
                />
              )}
            </Section>
          )}
          {tab === 'boosts' && (
            <Section title={t('boosts.title')} description={t('boosts.description')}>
              {state.boosts && !state.boosts.ok ? (
                <RetryProblem problem={state.boosts.problem} retry={state.retryBoosts} pending={state.boostLoading} />
              ) : state.boostLoading ? (
                <p role="status">{a('loading')}</p>
              ) : (
                <>
                  <DataTable
                    rows={visibleBoosts}
                    rowKey={r => `${r.bookingId}|${r.boostedAt}`}
                    empty={<EmptyState title={t('boosts.empty')} />}
                    columns={[
                      { key: 'when', header: t('boosts.colWhen'), cell: r => formatDateTime(r.boostedAt, locale) },
                      {
                        key: 'user',
                        header: t('boosts.colUser'),
                        cell: r => (
                          <Link
                            href={`/users/${encodeURIComponent(r.userId)}`}
                            className="underline underline-offset-4"
                          >
                            {r.userIdentity || shortId(r.userId)}
                          </Link>
                        ),
                      },
                      {
                        key: 'slot',
                        header: t('boosts.colSlot'),
                        cell: r => (
                          <Link
                            href={`/bookings/${encodeURIComponent(r.bookingId)}`}
                            className={`rounded px-2 py-1 ${DIR_TINT[r.direction]}`}
                          >
                            {r.date} · {r.time.slice(0, 5)}
                          </Link>
                        ),
                      },
                      {
                        key: 'fee',
                        header: t('boosts.colFee'),
                        cell: r => {
                          const b = boostView(r);
                          return (
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <span>
                                {b.free
                                  ? b.targeted
                                    ? t('boosts.freeTargeted')
                                    : t('boosts.free')
                                  : money(r.fee ?? 0)}
                              </span>
                              {b.admin && (
                                <Badge variant="outline" title={t('boosts.adminTooltip', { id: r.grantedBy ?? '' })}>
                                  {t('boosts.adminBadge')} · {shortId(r.grantedBy ?? '')}
                                </Badge>
                              )}
                            </div>
                          );
                        },
                        align: 'right',
                      },
                    ]}
                  />
                  {boosts && boosts.total > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-muted-foreground text-xs">
                        {t('boosts.pageInfo', {
                          from: number(skip + 1),
                          to: number(Math.min(skip + BOOST_LIMIT, boosts.total)),
                          total: number(boosts.total),
                        })}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          className="min-h-11"
                          variant="outline"
                          disabled={skip === 0}
                          onClick={() =>
                            change({ boost: skip === BOOST_LIMIT ? '' : String(skip / BOOST_LIMIT) }, true)
                          }
                        >
                          {t('boosts.prevPage')}
                        </Button>
                        <Button
                          className="min-h-11"
                          variant="outline"
                          disabled={skip + BOOST_LIMIT >= boosts.total}
                          onClick={() => change({ boost: String(skip / BOOST_LIMIT + 2) }, true)}
                        >
                          {t('boosts.nextPage')}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </Section>
          )}
          {tab === 'payments' && (
            <Section title={t('captured.title')} description={t('captured.description')}>
              <DataTable
                rows={state.primary?.captured ?? []}
                rowKey={r => r.paymentIntentId}
                empty={<EmptyState title={t('captured.empty')} />}
                columns={[
                  {
                    key: 'id',
                    header: t('captured.title'),
                    cell: r => (
                      <Button
                        variant="ghost"
                        className="min-h-11 max-w-full font-mono text-xs"
                        title={r.paymentIntentId}
                        aria-label={`${a('copy')} ${r.paymentIntentId}`}
                        onClick={() => copyId(r.paymentIntentId)}
                      >
                        {shortId(r.paymentIntentId)}
                      </Button>
                    ),
                  },
                  { key: 'when', header: t('boosts.colWhen'), cell: r => formatDateTime(r.createdAt, locale) },
                  {
                    key: 'amount',
                    header: f('amount'),
                    cell: r => formatMoney(r.capturedAmount, locale, { currency: r.currency || 'SGD' }),
                    align: 'right',
                  },
                  { key: 'status', header: f('status'), cell: r => <Badge variant="outline">{r.status}</Badge> },
                ]}
              />
            </Section>
          )}
          {tab === 'withdrawals' &&
            (state.withdrawals && !state.withdrawals.ok ? (
              <RetryProblem
                problem={state.withdrawals.problem}
                retry={state.retryWithdrawals}
                pending={state.withdrawalLoading}
              />
            ) : state.withdrawalLoading ? (
              <p role="status">{a('loading')}</p>
            ) : (
              <WithdrawalsTable rows={wdRows ?? []} />
            ))}
        </>
      )}
    </PageContainer>
  );
}
