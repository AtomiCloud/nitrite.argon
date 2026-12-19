'use client';
import { useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { ChevronDown, RotateCw } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { DataTable, type Column } from '@/components/data/data-table';
import { PendingResults } from '@/components/data/pending-results';
import { Button } from '@/components/ui/button';
import { ProblemState } from '@/components/problem-state';
import { Money } from '@/components/data/money';
import { formatSignedMoney } from '@/components/data/money-format';
import { formatNumber } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import type { ApiResult } from '@/lib/api/problem';
import type { BookingAnalysisPnlRowRes, BookingTerminalPnlRowRes } from '@/lib/api/core/data-contracts';
import { HistoryNote } from '../history-note';
import { ActiveFilters, Kpi, RangeFields, useRangeLabel } from '../controls';
import { defaultRange, wireMonth } from '../query';
import {
  completedProfit,
  terminatedProfit,
  withdrawalProfit,
  contribution,
  ebitda,
  terminalZeroFill,
  terminalTotals,
  pnlZeroFill,
  pnlTotals,
  pnlCashNet,
  profitPct,
  profitPctTotals,
  estimatedRecoveryCount,
  uncostedCompletedCount,
  costCoverage,
  pnlWithdrawalBreakdown,
  type TerminalPnlRow,
  type PnlMonthRow,
} from './pnl';

export function PnlView({
  from,
  to,
  terminal,
  cash,
}: {
  from: string;
  to: string;
  terminal: ApiResult<BookingTerminalPnlRowRes[]>;
  cash: ApiResult<BookingAnalysisPnlRowRes[]>;
}) {
  const t = useTranslations('pnl');
  const partner = useTranslations('partners.pnl');
  const tb = useTranslations('busy');
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const sp = useSearchParams();
  const tab = sp.get('tab') === 'cash' ? 'cash' : 'earned';
  const [expanded, setExpanded] = useState('');
  const [navigating, startNavigation] = useTransition();
  const [reloading, startReload] = useTransition();
  const busy = navigating || reloading;
  // text-only amounts (strings, the navy total band) still get the true minus
  const money = (n: number) => formatSignedMoney(n, locale);
  const rangeLabel = useRangeLabel();
  const count = (n: number) => formatNumber(n, locale);
  const pct = (n: number | null) =>
    n === null ? '—' : formatNumber(n * 100, locale, { maximumFractionDigits: 1 }) + '%';
  const month = (s: string) =>
    s
      ? new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
          new Date(`${s.slice(3)}-${s.slice(0, 2)}-01T00:00:00Z`),
        )
      : t('total');
  const rows = terminal.ok ? terminalZeroFill(terminal.data, wireMonth(from), wireMonth(to)) : [];
  const total = terminalTotals(rows);
  const cashRows = cash.ok ? pnlZeroFill(cash.data, wireMonth(from), wireMonth(to)) : [];
  const cashTotal = pnlTotals(cashRows);
  const selected = rows.find(r => r.month === expanded);
  // a result (profit, net): green when it made money, red when it lost
  const delta = (n: number) => <Money value={n} tone="delta" />;
  const defaults = defaultRange();
  const rangeIsDefault = from === defaults.from && to === defaults.to;
  function rangeChange(nextFrom: string, nextTo: string) {
    const next = new URLSearchParams(sp);
    next.set('from', nextFrom);
    next.set('to', nextTo);
    startNavigation(() => router.replace(`/pnl?${next}`, { scroll: false }));
  }
  function rangeReset() {
    const next = new URLSearchParams(sp);
    next.delete('from');
    next.delete('to');
    startNavigation(() => router.replace(`/pnl${next.size ? `?${next}` : ''}`, { scroll: false }));
  }
  function tabChange(next: string) {
    const params = new URLSearchParams(sp);
    if (next === 'earned') params.delete('tab');
    else params.set('tab', next);
    window.history.pushState(null, '', `/pnl${params.size ? `?${params}` : ''}`);
  }
  const earnedColumns: Column<TerminalPnlRow>[] = [
    {
      key: 'month',
      header: t('colMonth'),
      cell: r => (
        <div className="flex flex-col items-start gap-1">
          <Button
            className="min-h-11 px-0"
            variant="ghost"
            aria-expanded={expanded === r.month}
            aria-controls="pnl-month-detail"
            onClick={() => setExpanded(expanded === r.month ? '' : r.month)}
          >
            {month(r.month)}
            <ChevronDown className={expanded === r.month ? 'rotate-180' : ''} />
          </Button>
          <span className="text-muted-foreground text-xs">{pct(r.gwRate)}</span>
        </div>
      ),
    },
    {
      key: 'completed',
      header: t('earned.colCompleted'),
      align: 'right',
      cell: r => (
        <div title={t('earned.completedHint')}>
          {delta(completedProfit(r))}
          <div className="text-muted-foreground text-xs">
            {count(r.completedCount)}
            {uncostedCompletedCount(r) > 0 ? ' *' : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'terminated',
      header: t('earned.colTerminated'),
      align: 'right',
      cell: r => (
        <div title={t('earned.terminatedHint')}>
          {delta(terminatedProfit(r))}
          <div className="text-muted-foreground text-xs">
            {count(r.terminatedCount)}
            {estimatedRecoveryCount(r) > 0 ? ' *' : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'withdrawal',
      header: t('earned.colWithdrawals'),
      align: 'right',
      cell: r => (
        <div title={t('earned.withdrawalsHint')}>
          {delta(withdrawalProfit(r))}
          <div className="text-muted-foreground text-xs">{count(r.withdrawalCount)}</div>
        </div>
      ),
    },
    {
      key: 'contribution',
      header: t('earned.colContribution'),
      align: 'right',
      cell: r => (
        <span title={t('earned.contributionHint')}>
          <Money value={contribution(r)} />
        </span>
      ),
    },
    {
      key: 'infra',
      header: t('earned.colInfra'),
      align: 'right',
      cell: r => (
        <div title={t(`earned.infraSource.${r.infraSource}`)}>
          <Money value={-r.infrastructure} tone="none" />
          {r.infraSource !== 'settings' ? ' *' : ''}
          {r.infraDays !== r.infraDaysInMonth ? (
            <div className="text-muted-foreground text-xs">
              {t('earned.infraProrated', { days: r.infraDays, of: r.infraDaysInMonth })}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'ebitda',
      header: t('earned.colEbitda'),
      align: 'right',
      cell: r => <strong title={t('earned.ebitdaHint')}>{delta(ebitda(r))}</strong>,
    },
    {
      key: 'pct',
      header: t('earned.colProfitPct'),
      align: 'right',
      cell: r => <span title={t('earned.profitPctHint')}>{pct(profitPct({ ...r, ebitda: ebitda(r) }))}</span>,
    },
  ];
  const cashColumns: Column<PnlMonthRow>[] = [
    { key: 'month', header: t('colMonth'), cell: r => month(r.month) },
    { key: 'deposits', header: t('cash.colDeposits'), align: 'right', cell: r => <Money value={r.deposits} /> },
    {
      key: 'withdrawals',
      header: t('cash.colWithdrawals'),
      align: 'right',
      cell: r => (
        <div>
          <Money value={r.withdrawalTotal} />
          <div className="text-muted-foreground text-xs">{count(r.withdrawalCount)}</div>
        </div>
      ),
    },
    {
      key: 'fee',
      header: partner('withdrawalFeeIncome'),
      align: 'right',
      cell: r => <Money value={r.withdrawalFeeIncome} />,
    },
    {
      key: 'gateway',
      header: t('cash.colGwFees'),
      align: 'right',
      cell: r => <Money value={-r.gatewayFees} tone="none" />,
    },
    { key: 'net', header: t('cash.colCashNet'), align: 'right', cell: r => <strong>{delta(pnlCashNet(r))}</strong> },
  ];
  return (
    <PageContainer wide>
      <PageHeader
        title={t('title')}
        actions={
          <Button
            className="min-h-11"
            variant="outline"
            loading={reloading}
            loadingLabel={tb('refreshing')}
            onClick={() => startReload(() => router.refresh())}
          >
            <RotateCw />
            {t('reload')}
          </Button>
        }
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div role="group" aria-label={t('title')} className="bg-muted flex rounded-xl p-1">
          {['earned', 'cash'].map(v => (
            <Button
              key={v}
              className="min-h-11"
              variant={tab === v ? 'default' : 'ghost'}
              aria-pressed={tab === v}
              onClick={() => tabChange(v)}
            >
              {t(`tabs.${v}`)}
            </Button>
          ))}
        </div>
        <RangeFields from={from} to={to} onChange={rangeChange} />
      </div>
      <ActiveFilters
        chips={rangeIsDefault ? [] : [{ key: 'range', label: rangeLabel(from, to), onRemove: rangeReset }]}
        onReset={rangeReset}
      />
      <p className="text-muted-foreground text-xs">{t('range.hint')}</p>
      <HistoryNote from={from} />
      <PendingResults pending={busy} className="flex flex-col gap-7">
        {tab === 'earned' ? (
          terminal.ok ? (
            <>
              <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi label={t('earned.colEbitda')} value={delta(total.ebitda)} />
                <Kpi label={t('earned.colContribution')} value={money(total.contribution)} />
                <Kpi label={t('earned.colProfitPct')} value={pct(profitPctTotals(rows))} />
                <Kpi label={t('earned.colCompleted')} value={count(total.completedCount)} />
              </dl>
              <div>
                <h2 className="text-lg font-extrabold">{t('earned.title')}</h2>
                <p className="text-muted-foreground mt-1 max-w-4xl text-sm">{t('earned.description')}</p>
              </div>
              {rows.some(r => r.infraSource === 'missing') ? (
                <p role="alert" className="bg-danger-soft text-danger-soft-foreground rounded-xl p-4 text-sm">
                  {t('earned.infraSource.missing')}
                </p>
              ) : null}
              <DataTable rows={rows} columns={earnedColumns} rowKey={r => r.month} caption={t('earned.title')} />
              <div className="bg-primary text-primary-foreground flex flex-wrap justify-between gap-4 rounded-2xl p-5">
                <div>
                  <span className="font-medium">{t('total')}</span>
                  <p className="mt-1 text-xs opacity-80">{t('earned.detailGwRate', { rate: pct(total.gwRate) })}</p>
                </div>
                <dl className="flex flex-wrap gap-x-8 gap-y-3">
                  {[
                    [
                      t('earned.colCompleted'),
                      money(total.completedProfit),
                      t('detail', { count: count(total.completedCount), amount: money(total.collected) }),
                    ],
                    [
                      t('earned.colTerminated'),
                      money(total.terminatedProfit),
                      t('detail', { count: count(total.terminatedCount), amount: money(total.kept) }),
                    ],
                    [
                      t('earned.colWithdrawals'),
                      money(total.withdrawalProfit),
                      t('detail', { count: count(total.withdrawalCount), amount: money(total.withdrawalGross) }),
                    ],
                    [t('earned.detailGwDeposits'), money(total.deposits)],
                    [t('earned.detailGwPaymentFees'), money(total.paymentFees)],
                    [t('earned.colContribution'), money(total.contribution)],
                    [t('earned.colInfra'), money(-total.infrastructure)],
                    [t('earned.colEbitda'), money(total.ebitda)],
                    [t('earned.colProfitPct'), pct(profitPctTotals(rows))],
                  ].map(([label, value, activity]) => (
                    <div key={label}>
                      <dt className="text-xs opacity-80">{label}</dt>
                      <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
                      {activity ? <dd className="mt-1 text-xs tabular-nums opacity-80">{activity}</dd> : null}
                    </div>
                  ))}
                </dl>
              </div>
              {selected ? (
                <section id="pnl-month-detail" className="surface p-5" aria-label={month(selected.month)}>
                  <h2 className="mb-4 font-extrabold">
                    {month(selected.month)} · {t('earned.detailWdTitle')}
                  </h2>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    {[
                      [t('earned.detailWdFeeIncome'), money(pnlWithdrawalBreakdown(selected).feeIncome)],
                      [t('earned.detailWdDepositFee'), money(-pnlWithdrawalBreakdown(selected).depositFee)],
                      [t('earned.detailWdPayoutFees'), money(-selected.payoutFees)],
                      [t('earned.detailGwDeposits'), money(selected.deposits)],
                      [t('earned.detailGwPaymentFees'), money(selected.paymentFees)],
                      [
                        t('earned.colCompleted'),
                        t('detail', { count: count(selected.completedCount), amount: money(selected.collected) }),
                      ],
                      [
                        t('earned.colTerminated'),
                        t('detail', { count: count(selected.terminatedCount), amount: money(selected.kept) }),
                      ],
                      [partner('colKtmbCost'), money(selected.ktmbCost)],
                      [t('earned.colWithdrawals'), money(selected.withdrawalGross)],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-muted-foreground text-xs">{label}</dt>
                        <dd className="mt-1 font-medium tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="text-muted-foreground mt-4 text-xs">
                    {t('earned.detailGwRate', { rate: pct(selected.gwRate) })}
                  </p>
                  <p className="text-muted-foreground mt-2 text-xs">
                    {t(`earned.infraSource.${selected.infraSource}`)}
                  </p>
                </section>
              ) : null}
              <div className="space-y-2">
                {rows.flatMap(r => [
                  uncostedCompletedCount(r) > 0 ? (
                    <p
                      key={`${r.month}-uncosted`}
                      className="bg-warning-soft text-warning-soft-foreground rounded-xl p-3 text-sm"
                    >
                      {month(r.month)}:{' '}
                      {t('earned.uncostedNote', {
                        n: uncostedCompletedCount(r),
                        m: r.completedCount,
                        pct: pct(costCoverage(r)),
                      })}
                    </p>
                  ) : null,
                  estimatedRecoveryCount(r) > 0 ? (
                    <p key={`${r.month}-estimated`} className="text-muted-foreground text-sm">
                      {month(r.month)}:{' '}
                      {t('earned.estimateNote', { n: estimatedRecoveryCount(r), m: r.terminatedCount })}
                    </p>
                  ) : null,
                ])}
              </div>
            </>
          ) : (
            <ProblemState problem={terminal.problem} />
          )
        ) : cash.ok ? (
          <>
            <dl className="grid grid-cols-2 gap-3">
              <Kpi label={t('cash.colCashNet')} value={delta(pnlCashNet(cashTotal))} />
              <Kpi label={t('cash.colDeposits')} value={money(cashTotal.deposits)} />
            </dl>
            <div>
              <h2 className="text-lg font-extrabold">{t('cash.title')}</h2>
              <p className="text-muted-foreground mt-1 text-sm">{t('cash.description')}</p>
            </div>
            <DataTable
              rows={[...cashRows, { ...cashTotal, month: '' }]}
              columns={cashColumns}
              rowKey={r => r.month || 'total'}
              caption={t('cash.title')}
            />
            <p className="bg-info-soft text-info-soft-foreground rounded-xl p-4 text-sm">{t('cash.cashNote')}</p>
          </>
        ) : (
          <ProblemState problem={cash.problem} />
        )}
      </PendingResults>
    </PageContainer>
  );
}
