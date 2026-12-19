'use client';
import { isMaskedNumber } from '@/features/pii/logic';
import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ChevronRight, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { EmptyState } from '@/components/data/empty-state';
import { RowCell, RowHead, RowHeadCell, RowItem, RowLink, RowList } from '@/components/data/row-list';
import { StatusBadge } from '@/components/data/status-badge';
import type { WithdrawalPrincipalRes, WithdrawalRes, WalletPrincipalRes } from './model';
import { CreateWithdrawal } from './create-withdrawal';
import { WithdrawalActions } from './withdrawal-actions';
import {
  isCardRefund,
  cardRefundTitleI18nKey,
  refundProgress,
  REFUND_TYPICAL_DAYS,
  REFUND_SLOW_DAYS,
  shortenId,
  rmiActions,
  sliceErrors,
  sliceError,
  withdrawalNet,
} from './withdrawal';
import {
  withdrawalMatchesSearch,
  paginateWithdrawals,
  totalPages,
  pageFromParam,
  WITHDRAWAL_PAGE_SIZE,
} from './withdrawal-list';
import {
  buildExportQuery,
  withdrawalFiltersFromUrl,
  exportErrorMessage,
  filenameFromContentDisposition,
  fallbackExportFilename,
  triggerBlobDownload,
} from './withdrawal-export';
import { FilterResults, FilterScope, Filters, panel, WithdrawalStatus, useMoney } from './ui';

const STATUSES = ['Pending', 'Processing', 'Completed', 'Cancel', 'Rejected', 'RequireManualIntervention'];
function WithdrawalTitle({ w }: { w: WithdrawalPrincipalRes }) {
  const { t, money } = useMoney();
  return (
    <>
      {t(isCardRefund(w.record) ? cardRefundTitleI18nKey(w.status.status) : 'withdrawals.card.amountToPayNow', {
        amount: money(
          w.status.status === 'Completed' && w.payout ? withdrawalNet(w.record.amount, w.payout.fee)! : w.record.amount,
        ),
        payNowNumber: w.record.payNowNumber ?? '',
      })}
    </>
  );
}
function Payout({ w }: { w: WithdrawalPrincipalRes }) {
  const { t, money } = useMoney();
  return w.payout ? (
    <dl className="text-muted-foreground grid gap-1 text-xs">
      <div className="flex justify-between gap-2">
        <dt>{t('money.gross')}</dt>
        <dd className="tabular">{money(w.record.amount)}</dd>
      </div>
      <div className="flex justify-between gap-2 font-medium">
        <dt>{t('money.net')}</dt>
        <dd className="tabular">{money(withdrawalNet(w.record.amount, w.payout.fee)!)}</dd>
      </div>
      {w.payout.confirmationNumber && (
        <div className="flex justify-between gap-2">
          <dt>{t('withdrawals.card.confirmationNo')}</dt>
          <dd className="text-right break-all">{w.payout.confirmationNumber ?? '—'}</dd>
        </div>
      )}
      {w.payout.fee !== 0 && (
        <div className="flex justify-between gap-2">
          <dt>{t('withdrawals.card.fee')}</dt>
          <dd className="tabular">{money(w.payout.fee)}</dd>
        </div>
      )}
      {w.payout.reconcileAttempts > 0 && (
        <div>{t('withdrawals.card.reconcileAttempts', { count: w.payout.reconcileAttempts })}</div>
      )}
    </dl>
  ) : null;
}

/** The payout in a list row: net amount, and the fee when there is one. The full breakdown is on the detail page. */
function PayoutSummary({ w }: { w: WithdrawalPrincipalRes }) {
  const { t, money } = useMoney();
  if (!w.payout) return null;
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span>
        <span className="text-muted-foreground">{t('money.net')} </span>
        <span className="tabular font-semibold">{money(withdrawalNet(w.record.amount, w.payout.fee)!)}</span>
      </span>
      {w.payout.fee !== 0 ? (
        <span className="text-muted-foreground tabular text-xs">
          {t('money.fee')} {money(w.payout.fee)}
        </span>
      ) : null}
    </p>
  );
}

function ExportWithdrawals({ scopeUserId }: { scopeUserId?: string }) {
  const { t } = useMoney();
  const tb = useTranslations('busy');
  const sp = useSearchParams();
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <Button
        variant="outline"
        loading={busy}
        loadingLabel={tb('exporting')}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          try {
            const filters = withdrawalFiltersFromUrl(new URL(`http://local/?${sp}`));
            if (scopeUserId) filters.UserId = scopeUserId;
            const res = await fetch(`/api/zinc/api/v1.0/Withdrawal/export?${buildExportQuery(filters)}`, {
              headers: { Accept: 'text/csv, application/problem+json, application/json' },
            });
            if (res.status === 401) {
              window.location.assign(
                new URL(`/sign-in?${new URLSearchParams({ returnTo: `/withdrawals?${sp}` })}`, window.location.origin)
                  .href,
              );
              return;
            }
            if (!res.ok) {
              toast.error(
                await exportErrorMessage(res, {
                  forbidden: t('withdrawals.export.forbidden'),
                  unavailable: t('withdrawals.export.unavailable'),
                  failed: t('withdrawals.export.failed'),
                }),
              );
              return;
            }
            triggerBlobDownload(
              await res.blob(),
              filenameFromContentDisposition(res.headers.get('content-disposition')) ??
                fallbackExportFilename(filters.After, filters.Before),
              {
                createObjectURL: URL.createObjectURL,
                revokeObjectURL: URL.revokeObjectURL,
                createAnchor: () => document.createElement('a'),
                append: a => document.body.append(a),
                defer: setTimeout,
              },
            );
          } catch {
            toast.error(t('withdrawals.export.failed'));
          } finally {
            setBusy(false);
          }
        }}
      >
        {t('withdrawals.export.trigger')}
      </Button>
      {sp.get('search')?.trim() && (
        <p className="text-muted-foreground mt-2 max-w-xs text-xs">{t('withdrawals.export.searchHint')}</p>
      )}
    </div>
  );
}

export function WithdrawalsView({
  rows,
  admin,
  owner,
  userId,
  wallet,
}: {
  rows: WithdrawalPrincipalRes[];
  admin: boolean;
  owner: boolean;
  userId: string;
  wallet: WalletPrincipalRes;
}) {
  const { t, money, date } = useMoney();
  const sp = useSearchParams();
  const filtered = rows.filter(w => withdrawalMatchesSearch(w, sp.get('search') ?? ''));
  const pages = totalPages(filtered, WITHDRAWAL_PAGE_SIZE);
  const page = Math.min(pageFromParam(sp.get('page')), pages);
  const visible = paginateWithdrawals(filtered, page, WITHDRAWAL_PAGE_SIZE);
  function href(p: number) {
    const q = new URLSearchParams(sp);
    q.set('page', String(p));
    return `/withdrawals?${q}`;
  }
  return (
    <PageContainer className="pb-24 md:pb-10">
      <PageHeader
        title={t('withdrawals.list.title')}
        description={t('withdrawals.create.balanceLabel', { amount: money(wallet.usable) })}
        actions={
          <>
            <CreateWithdrawal userId={userId} wallet={wallet} />
            {owner && <ExportWithdrawals scopeUserId={admin ? undefined : userId} />}
          </>
        }
      />
      <FilterScope>
        <Filters
          clientSearch
          collapseAdvanced
          fields={[
            { name: 'search', label: t('money.filters.search'), placeholder: t('money.filters.withdrawalExample') },
            {
              name: 'status',
              label: t('fields.status'),
              options: [
                { value: '', label: t('withdrawals.list.statusNone') },
                ...STATUSES.map(value => ({ value, label: t(`withdrawals.status.${value}`) })),
              ],
            },
            ...(admin
              ? [
                  { name: 'id', label: t('withdrawals.list.filterById') },
                  { name: 'userId', label: t('withdrawals.list.filterByUserId') },
                  { name: 'completerId', label: t('withdrawals.list.filterByCompleterId') },
                ]
              : []),
            { name: 'after', endName: 'before', label: t('money.dateRange'), type: 'dateRange' },
          ]}
        />
        <FilterResults>
          {!visible.length ? (
            <EmptyState title={t('withdrawals.list.notFound')} />
          ) : (
            <RowList
              cols="minmax(0,1.5fr) auto minmax(0,1fr) 23rem"
              label={t('withdrawals.list.title')}
              data-testid="withdrawal-list"
              head={
                <RowHead>
                  <RowHeadCell>{t('money.colWithdrawal')}</RowHeadCell>
                  <RowHeadCell>{t('money.colStatus')}</RowHeadCell>
                  <RowHeadCell>{t('money.colPayout')}</RowHeadCell>
                  <RowHeadCell align="end">{t('money.colActions')}</RowHeadCell>
                </RowHead>
              }
            >
              {visible.map(w => (
                <RowItem key={w.id} data-testid="withdrawal-row" data-status={w.status.status}>
                  <RowCell area="title">
                    <h2 className="font-display text-base leading-snug font-extrabold">
                      <RowLink href={`/withdrawals/${w.id}`}>
                        <WithdrawalTitle w={w} />
                      </RowLink>
                    </h2>
                    <p className="text-muted-foreground tabular mt-0.5 text-xs">{date(w.createAt)}</p>
                  </RowCell>
                  <RowCell area="tags">
                    <WithdrawalStatus status={w.status.status} />
                  </RowCell>
                  <RowCell area="meta">
                    {w.payout ? (
                      <PayoutSummary w={w} />
                    ) : (
                      <span className="text-muted-foreground hidden text-sm lg:inline">—</span>
                    )}
                  </RowCell>
                  <RowCell area="actions" interactive>
                    <WithdrawalActions withdrawal={w} admin={admin} cancelUserId={userId} compact />
                    <Button asChild variant="secondary" className="h-11 lg:size-9 lg:px-0">
                      <Link href={`/withdrawals/${w.id}`} tabIndex={-1} title={t('withdrawals.card.viewDetails')}>
                        <span className="lg:sr-only">{t('withdrawals.card.viewDetails')}</span>
                        <ChevronRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </RowCell>
                </RowItem>
              ))}
            </RowList>
          )}
          {filtered.length > WITHDRAWAL_PAGE_SIZE && (
            <nav aria-label={t('withdrawals.list.title')} className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted-foreground text-sm">
                {t('withdrawals.list.pageInfo', {
                  from: (page - 1) * WITHDRAWAL_PAGE_SIZE + 1,
                  to: Math.min(page * WITHDRAWAL_PAGE_SIZE, filtered.length),
                  total: filtered.length,
                })}
              </p>
              <div className="flex gap-2">
                {page > 1 && (
                  <Button variant="outline" onClick={() => window.history.pushState(null, '', href(page - 1))}>
                    {t('withdrawals.list.prevPage')}
                  </Button>
                )}
                {page < pages && (
                  <Button variant="outline" onClick={() => window.history.pushState(null, '', href(page + 1))}>
                    {t('withdrawals.list.nextPage')}
                  </Button>
                )}
              </div>
            </nav>
          )}
        </FilterResults>
      </FilterScope>
    </PageContainer>
  );
}

export function WithdrawalView({ withdrawal: w, admin }: { withdrawal: WithdrawalRes; admin: boolean }) {
  const { t, money, date } = useMoney();
  const p = w.principal;
  const rmi = p.status.status === 'RequireManualIntervention';
  const errors = sliceErrors(w);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t('withdrawals.refunds.copied'));
    } catch {
      toast.error(t('money.copyFailed'));
    }
  }
  return (
    <PageContainer className="max-w-4xl pb-24 md:pb-10">
      <PageHeader title={t('withdrawals.detail.title')} description={p.id} />
      <section className={`${panel} space-y-5`}>
        <div className="flex flex-wrap justify-between gap-3">
          <WithdrawalStatus status={p.status.status} />
          <span className="text-muted-foreground text-sm">
            {t(`withdrawals.method.${isCardRefund(p.record) ? 'CardRefund' : 'PayNow'}`)}
          </span>
        </div>
        <h2 className="text-2xl font-extrabold">
          <WithdrawalTitle w={p} />
        </h2>
        {isMaskedNumber(p.record.payNowNumber) ? (
          <p className="text-muted-foreground text-xs" data-testid="payout-masked-hint">
            {t('withdrawals.payout.maskedHint')}
          </p>
        ) : null}
        <p className="text-muted-foreground text-sm">{date(p.createAt)}</p>
        <Payout w={p} />
        <div className="text-sm">
          <span className="text-muted-foreground">{t('withdrawals.card.by')} </span>
          {admin ? (
            <Link className="break-all underline" href={`/users/${w.user.id}`}>
              {w.user.username ?? w.user.id}
            </Link>
          ) : (
            (w.user.username ?? w.user.id)
          )}
        </div>
      </section>
      {rmi && admin && (
        <section className="bg-danger-soft text-danger-soft-foreground space-y-3 rounded-2xl border p-5" role="alert">
          <h2 className="font-extrabold">{t('withdrawals.rmi.title')}</h2>
          <p className="text-sm">{t('withdrawals.rmi.description', { attempts: p.payout?.reconcileAttempts ?? 0 })}</p>
          {rmiActions(p).confirmationLines && (
            <p className="text-sm break-all">
              {p.payout?.confirmationNumber
                ? `${t('withdrawals.rmi.confirmationLine')} ${p.payout.confirmationNumber}`
                : t('withdrawals.rmi.noConfirmation')}
            </p>
          )}
          <p className="text-sm">{t(rmiActions(p).chooseActionKey)}</p>
          {errors.length > 0 && (
            <a href="#refund-evidence" className="inline-flex min-h-11 items-center text-sm underline">
              {t('money.sliceErrorsBelow', { count: errors.length })}
            </a>
          )}
        </section>
      )}
      <WithdrawalActions withdrawal={p} admin={admin} cancelUserId={w.user.id ?? ''} />
      {w.refunds?.length > 0 && (
        <section id="refund-evidence" className={`${panel} scroll-mt-24`}>
          <h2 className="text-lg font-extrabold">{t('withdrawals.refunds.title')}</h2>
          <p className="text-muted-foreground mt-1 text-sm">{t('withdrawals.refunds.description')}</p>
          <ul className="mt-5 grid gap-4">
            {w.refunds.map((r, i) => {
              const progress = refundProgress(r);
              const failed = !!sliceError(r) || progress.stage === 'failed';
              return (
                <li key={`${r.paymentIntentId}-${i}`} className="space-y-3 rounded-xl border p-4">
                  <div className="flex flex-wrap justify-between gap-3">
                    <span className="tabular text-lg font-semibold">{money(r.amount)}</span>
                    <StatusBadge tone={failed ? 'danger' : progress.stage === 'settled' ? 'success' : 'warning'}>
                      {sliceError(r)
                        ? t('money.refundCreationFailed')
                        : t.has(`withdrawals.refunds.status.${r.status}`)
                          ? t(`withdrawals.refunds.status.${r.status}`)
                          : r.status}
                    </StatusBadge>
                  </div>
                  {!failed && (
                    <ol
                      className="grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-2 text-xs" /* each step at least its longest word wide */
                    >
                      {['requested', 'accepted', 'settled'].map((step, index) => (
                        <li
                          key={step}
                          className={`border-t-2 pt-2 ${progress.stage !== 'failed' && index <= ['requested', 'accepted', 'settled'].indexOf(progress.stage) ? 'border-primary text-primary' : 'border-muted text-muted-foreground'}`}
                        >
                          {t(`withdrawals.refunds.progress.${['stepRequested', 'stepAccepted', 'stepSettled'][index]}`)}
                        </li>
                      ))}
                    </ol>
                  )}
                  {!failed && ['requested', 'accepted'].includes(progress.stage) && (
                    <p className={`text-xs ${progress.slow ? 'text-danger-soft-foreground' : 'text-muted-foreground'}`}>
                      {t(
                        progress.slow
                          ? r.acquirerReferenceNumber
                            ? 'withdrawals.refunds.progress.waitingSlow'
                            : 'withdrawals.refunds.progress.waitingSlowNoArn'
                          : 'withdrawals.refunds.progress.waiting',
                        { days: progress.daysWaiting, typical: REFUND_TYPICAL_DAYS, slow: REFUND_SLOW_DAYS },
                      )}
                    </p>
                  )}
                  {(
                    [
                      ['withdrawals.refunds.payment', r.paymentIntentId],
                      ['withdrawals.refunds.refundId', r.airwallexRefundId],
                      ['withdrawals.refunds.progress.arn', r.acquirerReferenceNumber],
                    ] as const
                  )
                    .filter(([, value]) => value)
                    .map(([key, value]) => (
                      <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">{t(key)}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="min-h-11"
                          title={value!}
                          onClick={() => void copy(value!)}
                        >
                          {shortenId(value!)}
                          <Copy className="size-3" aria-hidden="true" />
                          <span className="sr-only">{t('actions.copy')}</span>
                        </Button>
                      </div>
                    ))}
                  {sliceError(r) && (
                    <p role="alert" className="text-destructive text-xs">
                      {t('withdrawals.refunds.lastError', { message: sliceError(r)! })}
                    </p>
                  )}
                  <p className="text-muted-foreground text-xs">
                    {r.gatewayCheckedAt
                      ? t('withdrawals.refunds.progress.checkedAt', { at: date(r.gatewayCheckedAt) })
                      : t('withdrawals.refunds.progress.notChecked')}
                  </p>
                  {r.settledAt && (
                    <p className="text-muted-foreground text-xs">
                      {t('withdrawals.refunds.settledAt', { at: date(r.settledAt) })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {['Completed', 'Cancel', 'Rejected'].includes(p.status.status ?? '') && p.complete && (
        <section className={`${panel} space-y-3`}>
          <h2 className="font-extrabold">{t('withdrawals.card.completer')}</h2>
          {p.complete.completedAt && <p className="text-muted-foreground text-sm">{date(p.complete.completedAt)}</p>}
          {w.completer?.id &&
            (admin ? (
              <Link className="break-all underline" href={`/users/${w.completer.id}`}>
                {w.completer.username ?? w.completer.id}
              </Link>
            ) : (
              <p>{w.completer.username ?? w.completer.id}</p>
            ))}
          <p className="text-sm break-words whitespace-pre-wrap">{p.complete.note || t('withdrawals.card.noNote')}</p>
          {p.complete.receipt && (
            <Image
              unoptimized
              src={p.complete.receipt}
              width={1000}
              height={1000}
              alt={t('withdrawals.card.receiptAlt')}
              className="h-auto max-h-[600px] w-full rounded-xl object-contain"
            />
          )}
        </section>
      )}
    </PageContainer>
  );
}
