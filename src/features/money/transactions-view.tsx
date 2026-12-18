'use client';
import Link from 'next/link';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { StatusBadge } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import type { TransactionPrincipalRes, TransactionRes } from './model';
import { BucketLabel, FilterResults, FilterScope, Filters, panel, SignedAmount, useMoney } from './ui';

export const TRANSACTION_TYPES = [
  'BookingRequest',
  'BookingComplete',
  'BookingCancel',
  'BookingRefund',
  'BookingTerminated',
  'Deposit',
  'WithdrawRequest',
  'WithdrawComplete',
  'WithdrawCancelled',
  'WithdrawRejected',
  'Promotional',
  'Transfer',
];
export function TransactionsView({
  rows,
  admin,
  balance,
}: {
  rows: TransactionPrincipalRes[];
  admin: boolean;
  balance: number;
}) {
  const { t, money, date } = useMoney();
  return (
    <PageContainer className="pb-24 md:pb-10">
      <PageHeader
        title={t('transactions.list.title')}
        description={t('wallets.deposit.balance', { amount: money(balance) })}
      />
      <FilterScope>
        <Filters
          fields={[
            { name: 'search', label: t('money.filters.search'), placeholder: t('money.filters.transactionExample') },
            ...(admin ? [{ name: 'userId', label: t('transactions.list.userIdPlaceholder') }] : []),
            {
              name: 'transactionType',
              label: t('transactions.list.typePlaceholder'),
              options: [
                { value: '', label: t('transactions.list.typeNone') },
                ...TRANSACTION_TYPES.map(type => ({ value: type, label: t(`status.transactionType.${type}`) })),
              ],
            },
            { name: 'after', endName: 'before', label: t('money.dateRange'), type: 'dateRange' },
          ]}
        />
        <FilterResults>
          <DataTable
            rows={rows}
            rowKey={r => r.id}
            rowHref={r => `/transactions/${r.id}`}
            caption={t('transactions.list.title')}
            empty={<EmptyState title={t('transactions.list.emptyState')} />}
            columns={[
              {
                key: 'name',
                header: t('fields.name'),
                cell: r => <span className="font-medium">{r.name ?? r.id}</span>,
              },
              {
                key: 'type',
                header: t('transactions.list.colType'),
                cell: r =>
                  r.transactionType && t.has(`status.transactionType.${r.transactionType}`)
                    ? t(`status.transactionType.${r.transactionType}`)
                    : (r.transactionType ?? '—'),
              },
              { key: 'date', header: t('fields.date'), cell: r => date(r.createdAt) },
              {
                key: 'amount',
                header: t('fields.amount'),
                align: 'right',
                cell: r => <SignedAmount amount={r.amount} from={r.from} to={r.to} />,
              },
              { key: 'from', header: t('transactions.list.colFrom'), cell: r => <BucketLabel value={r.from} /> },
              { key: 'to', header: t('transactions.list.colTo'), cell: r => <BucketLabel value={r.to} /> },
            ]}
          />
        </FilterResults>
      </FilterScope>
    </PageContainer>
  );
}
export function TransactionView({ transaction, admin }: { transaction: TransactionRes; admin: boolean }) {
  const { t, date } = useMoney();
  const r = transaction.principal;
  return (
    <PageContainer className="max-w-3xl pb-24 md:pb-10">
      <PageHeader title={t('transactions.detail.title')} description={r.id} />
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">{r.name}</h2>
          <StatusBadge tone="info">
            {r.transactionType && t.has(`status.transactionType.${r.transactionType}`)
              ? t(`status.transactionType.${r.transactionType}`)
              : r.transactionType}
          </StatusBadge>
        </div>
        <p className="font-display mt-6 text-5xl font-extrabold tracking-tighter">
          <SignedAmount amount={r.amount} from={r.from} to={r.to} className="font-extrabold" />
        </p>
        <p className="text-muted-foreground mt-3 text-sm">{date(r.createdAt)}</p>
        <p className="mt-5 break-words whitespace-pre-wrap">{r.description}</p>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t pt-5">
          <div>
            <dt className="text-muted-foreground text-sm">{t('transactions.list.colFrom')}</dt>
            <dd className="mt-1 break-all">
              <BucketLabel value={r.from} />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">{t('transactions.list.colTo')}</dt>
            <dd className="mt-1 break-all">
              <BucketLabel value={r.to} />
            </dd>
          </div>
        </dl>
      </section>
      <section className={panel}>
        <h2 className="font-extrabold">{t('transactions.card.related')}</h2>
        <div className="mt-4 flex gap-3">
          <Button asChild variant="outline">
            <Link href={`/wallets/${transaction.wallet.id}`}>{t('transactions.card.walletLink')}</Link>
          </Button>
          {admin && (
            <Button asChild variant="outline">
              <Link href={`/users/${transaction.wallet.userId}`}>{t('transactions.card.userLink')}</Link>
            </Button>
          )}
        </div>
      </section>
    </PageContainer>
  );
}
