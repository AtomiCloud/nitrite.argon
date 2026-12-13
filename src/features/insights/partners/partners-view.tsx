'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { RotateCw, Tag, X, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { DataTable, type Column } from '@/components/data/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { ProblemState } from '@/components/problem-state';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage, type ApiResult } from '@/lib/api/problem';
import type { UserPrincipalRes, UserPartnerPnlRowRes } from '@/lib/api/core/data-contracts';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { formatMoney, formatNumber } from '@/lib/i18n/format';
import { HistoryNote } from '../history-note';
import { Kpi } from '../controls';
import { dayIso, isoDay, wireMonth } from '../query';
import {
  partnerPnlZeroFill,
  partnerPnlTotals,
  LIST_TICKET_PRICE,
  LIST_BOOST_PRICE,
  type PartnerPnlRow,
} from './partners';
export function PartnersView({
  partners,
  candidates,
  selected,
  pnl,
  from,
  to,
  fromMonth,
  toMonth,
}: {
  partners: UserPrincipalRes[];
  candidates: UserPrincipalRes[];
  selected: string;
  pnl: ApiResult<UserPartnerPnlRowRes[]> | null;
  from: string;
  to: string;
  fromMonth: string;
  toMonth: string;
}) {
  const t = useTranslations('partners');
  const actions = useTranslations('actions');
  const account = useTranslations('account');
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [untag, setUntag] = useState<UserPrincipalRes | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const money = (n: number) => formatMoney(n, locale);
  const count = (n: number) => formatNumber(n, locale);
  const month = (s: string) =>
    s
      ? new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
          new Date(`${s.slice(3)}-${s.slice(0, 2)}-01T00:00:00Z`),
        )
      : t('pnl.total');
  const selectedPartner = partners.find(p => p.id === selected);
  const pool = candidates.filter(
    c => c.id && !(c.extraRoles ?? []).includes('partner') && !partners.some(p => p.id === c.id),
  );
  const visible = pool
    .filter(c => `${c.username ?? ''} ${c.email ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 10);
  const rows = pnl?.ok ? partnerPnlZeroFill(pnl.data, fromMonth, toMonth) : [];
  const total = partnerPnlTotals(rows);
  function navigate(patch: Record<string, string>, push = false) {
    const params = new URLSearchParams(sp);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    start(() => {
      router[push ? 'push' : 'replace'](`/partners?${params}`, { scroll: false });
      router.refresh();
    });
  }
  async function tagUser(user: UserPrincipalRes) {
    if (!user.id) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vUserRolesCreate(user.id!, 'partner', '1'), t('tag.error'));
    setBusy(false);
    if (!r.ok) {
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.success(t('tag.success', { username: user.username ?? '' }));
    setQuery('');
    navigate({ selected: user.id }, true);
  }
  async function untagUser() {
    if (!untag?.id) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vUserRolesDelete(untag.id!, 'partner', '1'), t('untag.error'));
    setBusy(false);
    if (!r.ok) {
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.success(t('untag.success', { username: untag.username ?? '' }));
    setUntag(null);
    navigate({ selected: selected === untag.id ? '' : selected });
  }
  function toggle(month: string) {
    setExpanded(previous => {
      const next = new Set(previous);
      if (next.has(month)) next.delete(month);
      else next.add(month);
      return next;
    });
  }
  const cols: Column<PartnerPnlRow>[] = [
    {
      key: 'month',
      header: t('pnl.colMonth'),
      cell: r =>
        r.month ? (
          <Button
            className="min-h-11 px-0"
            variant="ghost"
            aria-expanded={expanded.has(r.month)}
            aria-label={t(expanded.has(r.month) ? 'pnl.hideMoneyMovement' : 'pnl.showMoneyMovement', {
              month: month(r.month),
            })}
            onClick={() => toggle(r.month)}
          >
            {month(r.month)}
            <ChevronDown className={expanded.has(r.month) ? 'rotate-180' : ''} />
          </Button>
        ) : (
          <strong>{t('pnl.total')}</strong>
        ),
    },
    {
      key: 'tickets',
      header: t('pnl.colTickets'),
      align: 'right',
      cell: r => (
        <div>
          <strong>{r.bookings ? t('pnl.cellTicketPrice', { average: money(r.averageTicketPaid) }) : '—'}</strong>
          <div className="text-muted-foreground mt-1 text-xs">
            {t('pnl.cellTicketCount', { count: count(r.bookings) })}
          </div>
        </div>
      ),
    },
    {
      key: 'boosts',
      header: t('pnl.colBoosts'),
      align: 'right',
      cell: r => t('pnl.cellBoosts', { count: count(r.boostCount), paid: money(r.boostAmount) }),
    },
    { key: 'passengers', header: t('pnl.colPassengers'), align: 'right', cell: r => count(r.distinctPassengers) },
    { key: 'paid', header: t('pnl.colCollected'), align: 'right', cell: r => money(r.paidTotal) },
    { key: 'cost', header: t('pnl.colKtmbCost'), align: 'right', cell: r => money(r.ktmbCost) },
    {
      key: 'earned',
      header: t('pnl.colWeEarned'),
      align: 'right',
      cell: r => (
        <strong className={r.weEarned < 0 ? 'text-danger-soft-foreground' : 'text-success-soft-foreground'}>
          {money(r.weEarned)}
        </strong>
      ),
    },
    {
      key: 'profit',
      header: t('pnl.colTheyProfitEst'),
      align: 'right',
      cell: r => (
        <div
          title={t('pnl.theyProfitEstHint', {
            ticketPrice: money(LIST_TICKET_PRICE),
            boostPrice: money(LIST_BOOST_PRICE),
          })}
        >
          <strong>{money(r.theyProfitEst)}</strong>
          <div className="text-muted-foreground mt-1 text-xs">
            {t('pnl.ticketMarginLine', { margin: r.bookings ? money(r.ticketMarginAtList) : '—' })}
          </div>
          <div className="text-muted-foreground text-xs">
            {t('pnl.boostMarginLine', { margin: r.boostCount ? money(r.boostListGap) : '—' })}
          </div>
        </div>
      ),
    },
    {
      key: 'owed',
      header: t('pnl.colTopUp'),
      align: 'right',
      cell: r => (
        <strong
          className={r.topUpOwed > 0 ? 'text-warning-soft-foreground' : 'text-muted-foreground'}
          title={t(r.topUpOwed > 0 ? 'pnl.topUpHint' : 'pnl.topUpSettledHint')}
        >
          {money(r.topUpOwed)}
        </strong>
      ),
    },
  ];
  return (
    <PageContainer wide>
      <PageHeader
        title={t('title')}
        actions={
          <>
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/partners/invoices">{account('invoices')}</Link>
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => start(() => router.refresh())}
            >
              <RotateCw className={pending ? 'animate-spin' : ''} />
              {t('reload')}
            </Button>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="grid gap-4">
          <section className="bg-card rounded-2xl border p-4">
            <h2 className="font-semibold">{t('list.title')}</h2>
            <p className="text-muted-foreground mt-1 text-xs">{t('list.description', { count: partners.length })}</p>
            <ul className="mt-4 space-y-2">
              {partners.map(p => (
                <li
                  key={p.id}
                  className={`flex rounded-xl border ${selected === p.id ? 'border-primary bg-primary/5' : 'border-transparent'}`}
                >
                  <Button
                    className="h-auto min-h-14 min-w-0 flex-1 flex-col items-start gap-1 px-3 py-2 text-left"
                    variant="ghost"
                    aria-pressed={selected === p.id}
                    disabled={pending}
                    onClick={() => navigate({ selected: p.id ?? '' }, true)}
                  >
                    <span className="max-w-full truncate">@{p.username}</span>
                    <span className="text-muted-foreground max-w-full truncate text-xs font-normal">
                      {p.email ?? t('list.noEmail')}
                    </span>
                  </Button>
                  <Button
                    className="m-1 size-11 shrink-0"
                    variant="ghost"
                    aria-label={t('untag.aria', { username: p.username ?? '' })}
                    onClick={() => setUntag(p)}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
            {!partners.length ? <p className="text-muted-foreground mt-4 text-sm">{t('list.empty')}</p> : null}
          </section>
          <section className="bg-card rounded-2xl border p-4">
            <h2 className="font-semibold">{t('tag.title')}</h2>
            <p className="text-muted-foreground mt-1 text-xs">{t('tag.description')}</p>
            <label className="mt-4 block">
              <span className="sr-only">{t('tag.searchPlaceholder')}</span>
              <Input
                className="min-h-11"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={t('tag.searchPlaceholder')}
              />
            </label>
            <ul className="mt-3 space-y-2">
              {visible.map(c => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">@{c.username}</p>
                    <p className="text-muted-foreground truncate text-xs">{c.email}</p>
                  </div>
                  <Button
                    className="min-h-11"
                    size="sm"
                    variant="outline"
                    disabled={busy || pending}
                    onClick={() => void tagUser(c)}
                    title={t('tag.button')}
                    aria-label={`${t('tag.button')} ${c.username}`}
                  >
                    <Tag />
                  </Button>
                </li>
              ))}
            </ul>
            {!visible.length ? (
              <p className="text-muted-foreground mt-3 text-xs">
                {t(pool.length ? 'tag.noMatch' : 'tag.noMoreCandidates')}
              </p>
            ) : null}
          </section>
        </aside>
        <section className="min-w-0 space-y-5" aria-busy={pending}>
          <div className="bg-card flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-4">
            <div>
              <h2 className="text-lg font-semibold">{t('pnl.title')}</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                {selectedPartner ? `@${selectedPartner.username}` : t('pnl.description')}
              </p>
            </div>
            <div className="flex w-full gap-3 sm:w-auto">
              <label className="grid min-w-0 flex-1 gap-1 text-sm">
                {t('range.after')}
                <input
                  className="bg-background focus-visible:ring-ring h-11 min-w-0 rounded-lg border px-2 focus-visible:ring-2"
                  type="date"
                  max={dayIso(to)}
                  value={dayIso(from)}
                  onChange={e => {
                    if (e.target.value) {
                      const day = isoDay(e.target.value);
                      navigate({ from: wireMonth(day), to: toMonth, fromDay: day, toDay: to });
                    }
                  }}
                />
              </label>
              <label className="grid min-w-0 flex-1 gap-1 text-sm">
                {t('range.before')}
                <input
                  className="bg-background focus-visible:ring-ring h-11 min-w-0 rounded-lg border px-2 focus-visible:ring-2"
                  type="date"
                  min={dayIso(from)}
                  value={dayIso(to)}
                  onChange={e => {
                    if (e.target.value) {
                      const day = isoDay(e.target.value);
                      navigate({ from: fromMonth, to: wireMonth(day), fromDay: from, toDay: day });
                    }
                  }}
                />
              </label>
            </div>
            <p className="text-muted-foreground text-xs">{t('range.hint')}</p>
          </div>
          <HistoryNote from={from} />
          {!selectedPartner ? (
            <div className="bg-muted/40 text-muted-foreground rounded-2xl border border-dashed p-10 text-center text-sm">
              {t('pnl.noSelection')}
            </div>
          ) : pnl && !pnl.ok ? (
            <ProblemState problem={pnl.problem} />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3">
                <Kpi label={t('pnl.colWeEarned')} value={money(total.weEarned)} />
                <Kpi label={t('pnl.colTopUp')} value={money(total.topUpOwed)} />
              </dl>
              <p className="text-muted-foreground text-xs">
                {t('pnl.caption', { ticketPrice: money(LIST_TICKET_PRICE), boostPrice: money(LIST_BOOST_PRICE) })}
              </p>
              <DataTable
                rows={[...rows, { ...total, month: '' }]}
                columns={cols}
                rowKey={r => r.month || 'total'}
                caption={t('pnl.title')}
              />
              {rows
                .filter(r => expanded.has(r.month))
                .map(r => (
                  <section key={r.month} className="bg-card rounded-2xl border p-4">
                    <h3 className="font-medium">
                      {month(r.month)} · {t('pnl.moneyMovement')}
                    </h3>
                    <p className="text-muted-foreground mt-1 text-xs">{t('pnl.moneyMovementHint')}</p>
                    <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                      {[
                        [t('pnl.deposits'), money(r.deposits)],
                        [t('pnl.withdrawalsGross'), money(r.withdrawalGross)],
                        [t('pnl.withdrawalFeeIncome'), money(r.withdrawalFeeIncome)],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-muted-foreground text-xs">{label}</dt>
                          <dd className="mt-1 font-medium tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
            </>
          )}
        </section>
      </div>
      <Dialog
        open={untag !== null}
        onOpenChange={open => {
          if (!open && !busy) setUntag(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('untag.title')}</DialogTitle>
            <DialogDescription>{t('untag.body', { username: untag?.username ?? '' })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button className="min-h-11" variant="outline" disabled={busy} onClick={() => setUntag(null)}>
              {actions('cancel')}
            </Button>
            <Button className="min-h-11" variant="destructive" disabled={busy} onClick={() => void untagUser()}>
              {t('untag.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
