'use client';
import { useLocale, useTranslations } from 'next-intl';
import { DataTable } from '@/components/data/data-table';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { formatNumber } from '@/lib/i18n/format';
import { formatSignedMoney } from '@/components/data/money-format';
import {
  pnlWithdrawalBreakdown,
  withdrawalTotals,
  withdrawalLossAmount,
  blendedLossPct,
  type TerminalPnlRow,
} from '../pnl/terminal';
import { Section } from '../stats/ui';
import { EmptyState } from '@/components/data/empty-state';

export const deltaClass = (n: number) =>
  n > 0 ? 'text-success-soft-foreground' : n < 0 ? 'text-danger-soft-foreground' : '';
export function WithdrawalsTable({ rows }: { rows: TerminalPnlRow[] }) {
  const t = useTranslations('analysis.withdrawals');
  const p = useTranslations('pnl');
  const locale = useLocale() as SupportedLocale;
  const money = (n: number) => formatSignedMoney(n, locale);
  const totals = withdrawalTotals(rows);
  const data = rows.map(r => ({
    key: r.month,
    month: monthLabel(r.month, locale),
    count: r.withdrawalCount,
    gross: r.withdrawalGross,
    ...pnlWithdrawalBreakdown(r),
    netLoss: withdrawalLossAmount(r),
    blendedLossPct: blendedLossPct(r),
  }));
  if (data.length) data.push({ key: 'total', month: p('total'), ...totals });
  return (
    <Section title={t('title')} description={t('description')}>
      <DataTable
        rows={data}
        rowKey={r => r.key}
        empty={<EmptyState title={t('empty')} />}
        columns={[
          { key: 'month', header: t('colMonth'), cell: r => r.month },
          { key: 'count', header: t('colCount'), cell: r => r.count, align: 'right' },
          { key: 'gross', header: t('colGross'), cell: r => money(r.gross), align: 'right' },
          { key: 'income', header: t('colFeeIncome'), cell: r => money(r.feeIncome), align: 'right' },
          { key: 'deposit', header: t('colDepositFee'), cell: r => money(r.depositFee), align: 'right' },
          { key: 'payout', header: t('colPayoutFees'), cell: r => money(r.payoutFees), align: 'right' },
          {
            key: 'loss',
            header: t('colNetLoss'),
            cell: r => <span className={`font-semibold ${deltaClass(-r.netLoss)}`}>{money(r.netLoss)}</span>,
            align: 'right',
          },
          {
            key: 'blended',
            header: t('colBlendedLossPct'),
            cell: r =>
              r.blendedLossPct == null
                ? '—'
                : `${formatNumber(r.blendedLossPct * 100, locale, { maximumFractionDigits: 1 })}%`,
            align: 'right',
          },
        ]}
      />
      <p className="text-muted-foreground text-xs">{t('grossNote')}</p>
    </Section>
  );
}
export function monthLabel(month: string, locale: SupportedLocale) {
  const match = /^(\d{2})-(\d{4})$/.exec(month);
  return match
    ? new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(Date.UTC(Number(match[2]), Number(match[1]) - 1, 1)),
      )
    : month;
}
