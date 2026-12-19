'use client';

import { useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FileText, RotateCw, AlertTriangle } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { DataTable } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { StatusBadge } from '@/components/data/status-badge';
import { Label } from '@/components/ui/label';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormat } from '@/hooks/use-format';
import { Money } from '@/components/data/money';
import { formatSignedMoney } from '@/components/data/money-format';
import * as invoice from './invoices';
import type { InvoicePageData } from './load';
import { useInvoices } from './use-invoices';
import { InvoiceSettings } from './invoice-settings';
import { ManualPricing } from './manual-pricing';
import { Button, Field, Hint, Kpis, Section, selectClass } from './invoice-ui';
import { BrandLoader } from '@/components/brand/brand-loader';

export function InvoicesView({
  data,
  month,
  months,
  today,
}: {
  data: InvoicePageData;
  month: invoice.Month;
  months: invoice.Month[];
  today: { year: number; month: number; day: number };
}) {
  const t = useTranslations('invoices');
  const all = useTranslations();
  const tb = useTranslations('busy');
  const f = useFormat();
  const c = useInvoices(data, month);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [navigating, startNavigation] = useTransition();
  const fm = (value: number) => formatSignedMoney(value, f.locale);
  const rm = (value: number) => formatSignedMoney(value, f.locale, { currency: 'MYR' });
  const monthLabel = (m: invoice.Month) =>
    f.calendarDate(new Date(Date.UTC(m.year, m.month - 1, 1)), { month: 'long', year: 'numeric' });
  const disabled = c.busy || c.issueOpen || navigating;
  const input = c.inputs;
  const computed = c.computed;
  const manual = c.manual;
  const closed = invoice.monthClosed(month);
  const documentButton = (suffix: string, id?: string, name?: string) => (
    <Button
      variant="outline"
      size="sm"
      title={name}
      aria-label={`${t('computed.colDocument')} ${name ?? suffix}`}
      disabled={c.documentBusy !== '' || (!id && (!c.usable || disabled))}
      loading={c.documentBusy === (id ? `${id}:${suffix}` : suffix)}
      loadingLabel={tb('opening')}
      onClick={() => (id ? void c.openStoredFor(id, suffix) : void c.openPreviewFor(suffix))}
    >
      <FileText />
      {suffix}
    </Button>
  );

  return (
    <PageContainer wide>
      <PageHeader
        title={t('title')}
        description={t('monthHint')}
        actions={
          <Button
            variant="outline"
            disabled={disabled}
            loading={c.reloading}
            loadingLabel={tb('refreshing')}
            onClick={() => void c.reloadAll()}
          >
            <RotateCw />
            {t('reload')}
          </Button>
        }
      />
      <div className="surface flex flex-wrap items-center gap-3 px-4 py-3">
        <Label htmlFor="invoice-month">{t('month')}</Label>
        <select
          id="invoice-month"
          className={`${selectClass} sm:w-56`}
          value={invoice.monthParam(month)}
          disabled={disabled}
          onChange={e => {
            const params = new URLSearchParams(searchParams.toString());
            params.set('month', e.target.value);
            startNavigation(() => router.replace(`/partners/invoices?${params}`, { scroll: false }));
          }}
        >
          {months.map(m => (
            <option key={invoice.monthParam(m)} value={invoice.monthParam(m)}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
        {navigating && (
          <span role="status" className="inline-flex">
            <BrandLoader className="size-4" />
            <span className="sr-only">{all('actions.loading')}</span>
          </span>
        )}
      </div>
      {c.blocked.length > 0 && !c.loading && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>{t('blockedTitle')}</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-1 pl-4">
              {c.blocked.map(reason => (
                <li key={reason}>
                  {all(reason === 'invoices.blocked.noFare' && !closed ? 'invoices.blocked.noFareOpen' : reason)}
                </li>
              ))}
            </ul>
            {c.blocked.some(
              reason => reason === 'invoices.blocked.noTerms' || reason === 'invoices.blocked.noPartners',
            ) && (
              <a className="underline" href="#invoice-settings">
                {t('settings.goToSettings')}
              </a>
            )}
            {c.blocked.includes('invoices.blocked.noFare') && (
              <a className="underline" href="#ktmb-fare">
                {t('fare.goTo')}
              </a>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Section title={t('gathered.title')} description={t('gathered.description')}>
        {c.errors.inputs && (
          <p role="alert" className="text-destructive text-sm">
            {c.errors.inputs}
          </p>
        )}
        {c.loading ? (
          <Skeleton className="h-48 w-full" />
        ) : !input ? (
          <EmptyState title={t('gathered.none')} />
        ) : (
          <>
            <Kpis
              items={[
                [t('gathered.tickets'), f.number(input.routes.reduce((sum, r) => sum + r.tickets, 0))],
                [t('gathered.revenue'), fm(input.routes.reduce((sum, r) => sum + r.revenue, 0))],
                [t('gathered.deposits'), fm(input.grossDeposits)],
                [t('gathered.fees'), fm(input.fees.gateway + input.fees.paymentMethod)],
                [
                  t('gathered.topups'),
                  <span key="topups">
                    {rm(input.topups.myr)}
                    <span className="text-muted-foreground block text-xs">{fm(input.topups.sgd)}</span>
                  </span>,
                ],
                [
                  t('gathered.fxRate'),
                  invoice.fxRate(input.topups) === 0 ? '—' : invoice.fxRate(input.topups).toFixed(5),
                ],
                [t('gathered.withdrawals'), f.number(input.withdrawals.count)],
                [t('gathered.infrastructure'), c.terms ? fm(c.terms.infrastructure) : '—'],
              ]}
            />
            <DataTable
              rows={input.routes}
              rowKey={r => r.key}
              columns={[
                { key: 'route', header: t('gathered.colRoute'), cell: r => t(`routes.${r.key}`) },
                { key: 'tickets', header: t('gathered.colTickets'), align: 'right', cell: r => f.number(r.tickets) },
                { key: 'revenue', header: t('gathered.colRevenue'), align: 'right', cell: r => fm(r.revenue) },
                {
                  key: 'fare',
                  header: (
                    <span className="inline-flex items-center">
                      {t('gathered.colFare')}
                      <Hint text={t('gathered.fareHint')} />
                    </span>
                  ),
                  align: 'right',
                  cell: r => {
                    const note = invoice.fareNote(r, closed);
                    const coverage = invoice.coveragePct(r);
                    return (
                      <div className={(c.fares[r.key] ?? 0) <= 0 && r.tickets > 0 ? 'text-destructive' : ''}>
                        {(c.fares[r.key] ?? 0) <= 0 ? '—' : rm(c.fares[r.key])}
                        {note && <p className="text-muted-foreground text-xs">{all(note.key, note.values)}</p>}
                        {coverage !== null && (
                          <p className="text-muted-foreground text-xs">
                            {t('gathered.fareCoverage', {
                              pct: f.number(coverage),
                              priced: f.number(r.pricedTickets ?? 0),
                              tickets: f.number(r.tickets),
                            })}
                            {r.ktmbFareSource === 'override' && r.measuredFare != null && (
                              <> · {t('gathered.fareMeasuredWas', { fare: rm(r.measuredFare) })}</>
                            )}
                          </p>
                        )}
                      </div>
                    );
                  },
                },
                {
                  key: 'terminated',
                  header: t('gathered.colTerminated'),
                  align: 'right',
                  cell: r => (
                    <>
                      {f.number(r.terminated.count)}
                      <p className="text-muted-foreground text-xs">{fm(r.terminated.keptRevenue)}</p>
                    </>
                  ),
                },
                {
                  key: 'boosts',
                  header: t('gathered.colBoosts'),
                  align: 'right',
                  cell: r => (
                    <>
                      {f.number(r.priority.paid)} (+{f.number(r.priority.free)})
                      <p className="text-muted-foreground text-xs">{fm(r.priority.fee)}</p>
                    </>
                  ),
                },
              ]}
            />
          </>
        )}
      </Section>

      <Section title={t('manual.title')} description={t('manual.description')}>
        <fieldset disabled={disabled} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="inv-seq" label={t('manual.seq')} value={c.seq} onChange={c.setSeq} />
            <Field id="inv-issue" label={t('manual.issueDate')} value={c.issueDate} onChange={c.setIssueDate} />
            <Field id="inv-due" label={t('manual.dueDate')} value={c.dueDate} onChange={c.setDueDate} />
            <Field
              id="inv-kept"
              label={t('manual.priorityKept')}
              hint={t('manual.priorityKeptHint')}
              type="number"
              step="0.01"
              value={manual.priorityKept.amount}
              onChange={value => c.setManual({ ...manual, priorityKept: { ...manual.priorityKept, amount: value } })}
            />
            <Field
              id="inv-kept-count"
              label={t('manual.priorityKeptCount')}
              type="number"
              step={1}
              value={manual.priorityKept.count}
              onChange={value => c.setManual({ ...manual, priorityKept: { ...manual.priorityKept, count: value } })}
            />
            <Field
              id="inv-transfers"
              label={t('manual.netTransfers')}
              hint={t('manual.netTransfersHint')}
              type="number"
              step="0.01"
              value={manual.netTransfers}
              onChange={value => c.setManual({ ...manual, netTransfers: value })}
            />
            <Field
              id="inv-promo-count"
              label={t('manual.promotionalCount')}
              type="number"
              step={1}
              value={manual.promotional.count}
              onChange={value => c.setManual({ ...manual, promotional: { ...manual.promotional, count: value } })}
            />
            <Field
              id="inv-promo"
              label={t('manual.promotional')}
              hint={t('manual.promotionalHint')}
              type="number"
              step="0.01"
              value={manual.promotional.amount}
              onChange={value => c.setManual({ ...manual, promotional: { ...manual.promotional, amount: value } })}
            />
            <Field
              id="inv-dup"
              label={t('manual.duplicates')}
              hint={t('manual.duplicatesHint')}
              type="number"
              step="0.01"
              value={manual.duplicates.refunded}
              onChange={value => c.setManual({ ...manual, duplicates: { ...manual.duplicates, refunded: value } })}
            />
            <Field
              id="inv-dup-count"
              label={`${t('manual.duplicates')} (${all('analysis.withdrawals.colCount')})`}
              type="number"
              step={1}
              min={0}
              value={manual.duplicates.count}
              onChange={value => c.setManual({ ...manual, duplicates: { ...manual.duplicates, count: value } })}
            />
          </div>
          <div className="space-y-4 border-t pt-5">
            <div className="flex items-center gap-2">
              <input
                id="inv-recovery"
                type="checkbox"
                className="size-4"
                checked={manual.recovery !== null}
                onChange={e =>
                  c.setManual({ ...manual, recovery: e.target.checked ? { freeBoosts: 0, tickets: 0 } : null })
                }
              />
              <Label htmlFor="inv-recovery">{t('manual.recovery')}</Label>
              <Hint text={t('manual.recoveryHint')} />
            </div>
            {manual.recovery && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="inv-rec-boosts"
                  label={t('manual.recoveryBoosts', { rate: c.terms ? fm(c.terms.recoveryPerBoost) : '—' })}
                  type="number"
                  step={1}
                  min={0}
                  value={manual.recovery.freeBoosts}
                  onChange={value => c.setManual({ ...manual, recovery: { ...manual.recovery!, freeBoosts: value } })}
                />
                <Field
                  id="inv-rec-tickets"
                  label={t('manual.recoveryTickets', { rate: c.terms ? fm(c.terms.recoveryPerTicket) : '—' })}
                  type="number"
                  step={1}
                  min={0}
                  value={manual.recovery.tickets}
                  onChange={value => c.setManual({ ...manual, recovery: { ...manual.recovery!, tickets: value } })}
                />
              </div>
            )}
          </div>
          <ManualPricing c={c} />
        </fieldset>
      </Section>

      <Section
        title={t('computed.title')}
        description={t('computed.description')}
        actions={
          <Button
            disabled={disabled || c.blocked.length > 0}
            loading={c.previewing}
            loadingLabel={tb('computing')}
            onClick={() => void c.runPreview()}
          >
            {t('computed.preview')}
          </Button>
        }
      >
        {!computed ? (
          <EmptyState title={t('computed.none')} />
        ) : (
          <>
            {c.stale && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertDescription>{t('computed.stale')}</AlertDescription>
              </Alert>
            )}
            <Kpis
              items={[
                [t('computed.tickets'), f.number(computed.totals.tickets)],
                [t('computed.revenue'), fm(computed.totals.revenue)],
                [t('computed.netProfit'), fm(computed.result.netProfit)],
                [t('computed.payable'), fm(invoice.payableTotal(computed))],
              ]}
            />
            <DataTable
              rows={computed.result.shares}
              rowKey={s => s.suffix}
              columns={[
                { key: 'partner', header: t('computed.colPartner'), cell: s => s.name },
                { key: 'earned', header: t('computed.colEarned'), align: 'right', cell: s => fm(s.earned) },
                {
                  key: 'advance',
                  header: (
                    <span className="inline-flex items-center">
                      {t('computed.colAdvance')}
                      <Hint text={t('computed.advanceHint')} />
                    </span>
                  ),
                  align: 'right',
                  cell: s => (s.advance === 0 ? '—' : fm(-s.advance)),
                },
                {
                  key: 'payable',
                  header: t('computed.colAmount'),
                  align: 'right',
                  cell: s => <strong>{fm(s.amount)}</strong>,
                },
                {
                  key: 'document',
                  header: t('computed.colDocument'),
                  align: 'right',
                  cell: s => documentButton(s.suffix, undefined, s.name),
                },
              ]}
            />
            <div className="flex flex-wrap justify-end gap-3 border-t pt-5">
              <Button
                variant="outline"
                disabled={disabled || !c.usable}
                loading={c.saving}
                loadingLabel={tb('saving')}
                onClick={() => void c.save()}
              >
                {t('saveDraft')}
              </Button>
              <Button disabled={disabled || !c.usable} aria-haspopup="dialog" onClick={() => c.setIssueOpen(true)}>
                {t('issue')}
              </Button>
            </div>
          </>
        )}
      </Section>

      <Section title={t('stored.title')} description={t('stored.description')}>
        {c.errors.stored ? (
          <div role="alert" className="flex flex-wrap items-center gap-3">
            <p className="text-destructive text-sm">{c.errors.stored}</p>
            <Button
              variant="outline"
              loading={c.listLoading}
              loadingLabel={tb('refreshing')}
              onClick={() => void c.loadList()}
            >
              {t('reload')}
            </Button>
          </div>
        ) : c.listLoading && !c.stored.length ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <DataTable
            rows={c.stored}
            rowKey={r => r.id}
            empty={<EmptyState title={t('stored.none')} />}
            columns={[
              {
                key: 'month',
                header: t('stored.colMonth'),
                cell: r => (
                  <span className={r.status === 'void' ? 'text-muted-foreground line-through' : 'font-medium'}>
                    {r.periodMonth} · {r.seq}
                  </span>
                ),
              },
              {
                key: 'status',
                header: t('stored.colStatus'),
                cell: r => (
                  <span className="inline-flex items-center gap-1">
                    <StatusBadge tone={r.status === 'issued' ? 'success' : r.status === 'void' ? 'danger' : 'neutral'}>
                      {t.has(`status.${r.status}`) ? t(`status.${r.status}`) : r.status}
                    </StatusBadge>
                    {r.ticketBasis === 'transcribed_from_issued' && <Hint text={t('stored.transcribedHint')} />}
                  </span>
                ),
              },
              {
                key: 'net',
                header: t('stored.colNetProfit'),
                align: 'right',
                cell: r => <Money value={r.netProfit} tone="delta" />,
              },
              { key: 'pool', header: t('stored.colPool'), align: 'right', cell: r => fm(r.poolTotal) },
              {
                key: 'actions',
                header: t('stored.colActions'),
                mobile: 'footer',
                align: 'right',
                cell: r => (
                  <div className="flex flex-wrap justify-end gap-2">
                    {(c.terms?.partners ?? []).map(p => (
                      <span key={p.suffix}>{documentButton(p.suffix, r.id, p.name)}</span>
                    ))}
                    {r.status === 'issued' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        disabled={disabled}
                        onClick={() => {
                          c.setVoidReason('');
                          c.setVoidTarget(r);
                        }}
                      >
                        {t('void')}
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Section>
      <InvoiceSettings c={c} today={today} />

      <Dialog
        open={c.issueOpen}
        onOpenChange={open => {
          if (!c.issuing) c.setIssueOpen(open);
        }}
      >
        <DialogContent showCloseButton={!c.issuing}>
          <DialogHeader>
            <DialogTitle>{t('issueConfirm.title')}</DialogTitle>
            <DialogDescription>
              {t('issueConfirm.body', {
                month: monthLabel(month),
                amount: computed ? fm(invoice.payableTotal(computed)) : '',
              })}
            </DialogDescription>
          </DialogHeader>
          {c.stale && (
            <p role="alert" className="text-destructive text-sm">
              {t('computed.stale')}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={c.issuing} onClick={() => c.setIssueOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              disabled={!c.usable}
              loading={c.issuing}
              loadingLabel={tb('issuing')}
              onClick={() => void c.confirmIssue()}
            >
              {t('issue')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={c.voidTarget !== null}
        onOpenChange={open => {
          if (!open && !c.voiding) c.setVoidTarget(null);
        }}
      >
        <DialogContent showCloseButton={!c.voiding}>
          <DialogHeader>
            <DialogTitle>{t('voidConfirm.title')}</DialogTitle>
            <DialogDescription>{t('voidConfirm.body')}</DialogDescription>
          </DialogHeader>
          <Field
            id="invoice-void-reason"
            label={t('voidConfirm.reason')}
            value={c.voidReason}
            onChange={c.setVoidReason}
            disabled={c.voiding}
          />
          <DialogFooter>
            <Button variant="outline" disabled={c.voiding} onClick={() => c.setVoidTarget(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={!c.voidReason.trim()}
              loading={c.voiding}
              loadingLabel={tb('voiding')}
              onClick={() => void c.confirmVoid()}
            >
              {t('void')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
