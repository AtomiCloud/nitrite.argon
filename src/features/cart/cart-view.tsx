'use client';
import { ArrowLeft, CreditCard, Pencil, QrCode, ShoppingCart, TrainFront, Trash2, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/data/empty-state';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/use-format';
import { problemMessage, type Failure } from '@/lib/api/problem';
import { brand } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { radioGroupKeyDown } from '@/components/radio-keys';
import type { CardApi } from '@/features/cards/api';
import { CardBrand, MaskedNumber } from '@/features/cards/card-brand';
import { brandLabel, cardExpiresBefore, isOnFile } from '@/features/cards/display';
import type { SavedCard } from '@/features/cards/model';
import { pathHere, useCardSave } from '@/features/cards/use-card-save';
import type { PassengerSummary } from '@/features/purchase/model';
import { CardPaymentPanel } from '@/features/purchase/card-payment-panel';
import { MethodChip } from '@/features/purchase/method-chip';
import type { AirwallexEnv } from '@/lib/env.shared';
import { cartApi, type CartPort } from './api';
import { OtherTimes, PartySwitch, SlotsSummary, TimesList } from '@/features/multislot/other-times';
import type { SlotChipsPort } from '@/features/multislot/chips-api';
import {
  groupTogether,
  isMultiTime,
  partyGroups,
  resolveParty,
  setGroupTogether,
  togetherGroup,
  type MultiSlotOffer,
} from '@/features/multislot/times';
import { CartConfirmDialog, type CartConfirming } from './confirm-dialog';
import { cartSignature, latestTrip, lineDate, problemKey } from './line-view';
import { effectiveCartMethod, type CartMethods } from './methods';
import type { CartLine, CartMethod, CartQuote } from './model';
import { PassengerEditDialog } from './passenger-edit-dialog';
import type { ConfirmedCart } from './attempt';
import { removeLine, updateLine, writeCart } from './store';
import { useCart, useUnresolved } from './use-cart';

/** The answer to one question (these lines, this refresh); an answer to an older question is never shown as current. */
type QuoteState =
  | { status: 'idle' }
  | { status: 'ok'; key: string; quote: CartQuote }
  | { status: 'error'; key: string; problem: Failure };

export interface CartViewProps {
  userId: string;
  methods: CartMethods;
  passengers: PassengerSummary[];
  card?: SavedCard | null;
  airwallexEnv?: AirwallexEnv;
  cardApi?: CardApi;
  /** when the server rendered this (changes on every refresh): the server's card then wins over the local one */
  loadedAt?: number;
  /** several times for one trip (zinc Payment/features multiSlot); null = hidden entirely */
  multiSlot?: MultiSlotOffer | null;
  /** injectable for tests */
  port?: CartPort;
  slotsPort?: SlotChipsPort;
}

/**
 * The cart page (phone first): the trips, who travels on each, the price from zinc's quote-lines (re-asked on every
 * change), and ONE checkout for all of them. The payment step is a method picker, so a second way to pay slots in
 * beside the card without touching the trip list.
 */
export function CartView({
  userId,
  methods,
  passengers,
  card: initialCard = null,
  airwallexEnv = 'demo',
  cardApi: cardApiOverride,
  loadedAt = 0,
  multiSlot = null,
  port: portOverride,
  slotsPort,
}: CartViewProps) {
  const t = useTranslations('cart');
  const tu = useTranslations('cart.unconfirmed');
  const tc = useTranslations('cards');
  const tx = useTranslations('purchaseFlow');
  const tf = useTranslations('flow');
  const tm = useTranslations('purchaseFlow.multiSlot');
  const f = useFormat();
  const router = useRouter();
  const ids = useId();
  const port = useMemo(() => portOverride ?? cartApi(), [portOverride]);
  const { lines: stored, ready } = useCart(userId);
  // what zinc is asked: `together` resolved from the group switches (only on while zinc offers it)
  const lines = useMemo(() => resolveParty(stored, multiSlot?.party === true), [stored, multiSlot?.party]);
  const sig = cartSignature(lines);
  // zinc has several times off, but a trip here still lists them: nothing is priced or paid until they are removed
  const needsEdit = multiSlot == null && stored.some(isMultiTime);

  // ---- price: zinc's quote-lines, re-asked whenever the trips change (or zinc moved the price) ----
  const [quoteState, setQuoteState] = useState<QuoteState>({ status: 'idle' });
  const [refresh, setRefresh] = useState(0);
  const [changed, setChanged] = useState(false);
  const seq = useRef(0);
  const key = `${refresh}#${sig}`;
  const failureText = t('summary.quoteFailed');
  useEffect(() => {
    if (!ready || lines.length === 0 || needsEdit) return;
    const mine = ++seq.current;
    void port.quote(userId, lines, failureText).then(r => {
      if (mine !== seq.current) return;
      setQuoteState(r.ok ? { status: 'ok', key, quote: r.data } : { status: 'error', key, problem: r.problem });
    });
    // `lines` is represented by `sig`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, port, userId, failureText, needsEdit]);

  const answered = quoteState.status !== 'idle' && quoteState.key === key;
  // a quote that was cached before the flag went off is never used
  const quote = quoteState.status === 'ok' && answered && !needsEdit ? quoteState.quote : null;
  const updating = lines.length > 0 && !answered && !needsEdit;
  const stale = quoteState.status === 'ok' && !answered;
  const shown = quoteState.status === 'ok' ? quoteState.quote : null;
  const problemsAny = needsEdit || (quote?.lines.some(l => l.problems.length > 0) ?? false);

  // ---- the saved card (same rules as the single-trip checkout) ----
  const [picked, setPicked] = useState<CartMethod | null>(methods.initial);
  const method = effectiveCartMethod(picked, methods);
  const [card, setCard] = useState<SavedCard | null>(initialCard);
  const [seenLoad, setSeenLoad] = useState(loadedAt);
  if (loadedAt !== seenLoad) {
    setSeenLoad(loadedAt);
    setCard(initialCard);
  }
  const [reactivating, setReactivating] = useState(false);
  const [cardError, setCardError] = useState('');
  const cardSave = useCardSave({ env: airwallexEnv, api: cardApiOverride });
  const onFile = isOnFile(card) ? card : null;
  const resetCard = cardSave.reset;
  const resetRef = useRef(resetCard);
  useEffect(() => {
    resetRef.current = resetCard;
  });
  useEffect(() => {
    if (method !== 'card') resetRef.current();
  }, [method]);
  const last = latestTrip(lines);
  const cardExpiring = onFile?.status === 'Active' && last != null && cardExpiresBefore(onFile, last);
  const cardReady = onFile?.status === 'Active' && !cardExpiring;
  const cardDeclined = onFile?.status === 'Invalid';
  const cardRef = useRef<HTMLElement>(null);

  // coming back to this tab refetches the server's view (flags, saved card)
  useEffect(() => {
    let lastAt = 0;
    const go = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastAt < 10_000) return;
      lastAt = Date.now();
      router.refresh();
    };
    window.addEventListener('focus', go);
    document.addEventListener('visibilitychange', go);
    return () => {
      window.removeEventListener('focus', go);
      document.removeEventListener('visibilitychange', go);
    };
  }, [router]);

  async function reactivate() {
    if (reactivating) return;
    setReactivating(true);
    setCardError('');
    const r = await cardSave.api.reactivate(tc('errors.reactivate'));
    setReactivating(false);
    if (!r.ok) {
      setCardError(problemMessage(r.problem));
      return;
    }
    setCard(r.data);
    toast.success(tc('invalid.reactivated'));
  }

  // ---- edit, remove, boost ----
  // any edit of the trips ends the "prices changed" notice (it was about the cart as it stood)
  function change(next: CartLine[]) {
    setChanged(false);
    if (!writeCart(userId, next)) toast.error(t('add.saveFailed'));
  }
  const [editing, setEditing] = useState<CartLine | null>(null);
  const [confirming, setConfirming] = useState<CartConfirming | null>(null);
  // the confirmation on screen is the unresolved attempt being checked (not a fresh one)
  const [resumed, setResumed] = useState(false);
  // a payment whose outcome nobody saw (this page, or before a reload): nothing else may be paid until it is resolved
  const unresolved = useUnresolved(userId);

  function resume() {
    const c: ConfirmedCart | null = unresolved?.confirmed ?? null;
    setResumed(true);
    setConfirming(
      c == null
        ? { lines: [], costs: [], total: '0', totalAmount: 0, method: 'card' }
        : { ...c, totalAmount: Number(c.total) || 0, method: 'card' },
    );
  }

  function review() {
    if (method == null || quote == null || lines.length === 0 || needsEdit) return;
    if (problemsAny || unresolved != null) return;
    if (method === 'card' && !cardReady) {
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (method !== 'card') return;
    // freeze exactly what the customer approves; a live re-quote behind the dialog must not replace it
    setResumed(false);
    setConfirming({
      lines,
      total: quote.total,
      costs: quote.lines.map(l => l.cost),
      totalAmount: quote.totalAmount,
      method,
    });
  }

  const canPay = method != null && quote != null && !problemsAny && lines.length > 0 && unresolved == null;

  // an unresolved payment stays reachable whatever the cart holds (even an emptied one)
  const recovery =
    unresolved != null && confirming == null ? (
      <section
        role="alert"
        className="bg-warning-soft text-warning-soft-foreground mb-4 flex flex-col gap-2 rounded-xl p-4 text-sm"
        data-testid="cart-unresolved"
      >
        <p className="font-semibold">{tu('title')}</p>
        <p>{tu('body')}</p>
        <Button size="sm" className="w-fit" onClick={resume} data-testid="cart-resume">
          {tu('resume')}
        </Button>
      </section>
    ) : null;

  const confirmDialog = (
    <CartConfirmDialog
      open={confirming != null}
      onOpenChange={o => {
        if (!o) setConfirming(null);
      }}
      confirming={confirming}
      userId={userId}
      valid={
        confirming == null ||
        resumed ||
        // a fresh confirmation is for lines zinc takes now: not while several times are off but still listed
        (!needsEdit && confirming.method === method && cardReady && cartSignature(confirming.lines) === sig)
      }
      onChanged={why => {
        setConfirming(null);
        // only a moved price is "prices changed"; a trip that cannot be booked is shown on its own line
        if (why === 'price-changed') setChanged(true);
        setRefresh(n => n + 1);
      }}
      onResolved={() => setConfirming(null)}
      port={portOverride}
    />
  );

  if (!ready) return <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-12" aria-busy="true" />;

  // both branches are [page, dialog] under one fragment, so the dialog keeps its state when the cart empties or refills
  if (lines.length === 0) {
    return (
      <>
        <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16" data-testid="cart-empty">
          <EmptyState
            mood="sleepy"
            icon={ShoppingCart}
            title={t('empty.title')}
            titleAs="h1"
            body={t('empty.body')}
            action={
              <Button asChild size="lg" variant="catch">
                <Link href="/schedules">{t('empty.cta')}</Link>
              </Button>
            }
          />
          {recovery}
        </div>
        {confirmDialog}
      </>
    );
  }

  const total = quote?.totalAmount ?? shown?.totalAmount ?? 0;
  const reviewButton = (
    <Button
      size="lg"
      variant="catch"
      className="w-full md:w-full"
      onClick={review}
      disabled={!canPay}
      loading={updating}
      loadingLabel={t('summary.updating')}
      data-testid="cart-review"
    >
      {t('pay.review')}
    </Button>
  );

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-32 md:pt-8 md:pb-12">
        <Link
          href="/schedules"
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('add.another')}
        </Link>
        <h1 className="page-enter mt-1 mb-2 text-4xl leading-none font-extrabold md:text-6xl">{t('title')}</h1>
        <p className="text-muted-foreground mb-6 text-sm" data-testid="cart-count">
          {t('trips', { count: lines.length })}
        </p>

        {recovery}

        {changed ? (
          <p
            role="status"
            className="bg-warning-soft text-warning-soft-foreground mb-4 rounded-xl p-3 text-sm font-medium"
            data-testid="cart-price-changed"
          >
            {t('summary.changed')}
          </p>
        ) : null}

        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_22rem] md:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <ul className="flex min-w-0 flex-col gap-4" data-testid="cart-lines" aria-label={t('title')}>
              {lines.map((l, i) => {
                const q = quote?.lines[i];
                const date = lineDate(l);
                const when = `${f.calendarDate(date, { dateStyle: 'medium' })} ${f.clock(l.time, { hourCycle: 'h12' })}`;
                const from = l.direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb;
                const to = l.direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands;
                return (
                  <li
                    key={l.id}
                    className={cn(
                      'surface flex flex-col gap-3 p-4',
                      q && q.problems.length > 0 && 'ring-destructive/50 ring-2',
                    )}
                    data-testid="cart-line"
                  >
                    <div className="flex items-start gap-3">
                      <span className="bg-primary text-primary-foreground flex size-11 shrink-0 -rotate-3 items-center justify-center rounded-xl shadow-[0_3px_0_0_var(--primary-deep)]">
                        <TrainFront className="size-5" aria-hidden="true" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="text-muted-foreground text-sm">
                          {f.calendarDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
                        </span>
                        {isMultiTime(l) ? (
                          <TimesList
                            trip={l}
                            className="font-display tabular text-xl leading-tight font-extrabold break-words"
                          />
                        ) : (
                          <span className="font-display tabular text-2xl leading-tight font-extrabold">
                            {f.clock(l.time, { hourCycle: 'h12' })}
                          </span>
                        )}
                        <span className="font-display font-bold">
                          {from} <span aria-hidden="true">→</span>
                          <span className="sr-only">{tf('to')}</span> {to}
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 shrink-0"
                        aria-label={t('line.removeLabel', { when, name: l.passenger.fullName })}
                        onClick={() => change(removeLine(stored, l.id))}
                        data-testid="cart-remove"
                      >
                        <Trash2 className="size-5" aria-hidden="true" />
                      </Button>
                    </div>

                    <div className="bg-muted flex items-center gap-3 rounded-xl p-3 text-sm">
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-muted-foreground text-xs">{t('line.passenger')}</span>
                        <span className="font-medium break-words" data-testid="cart-line-passenger">
                          {l.passenger.fullName}
                        </span>
                        <span className="text-muted-foreground text-xs uppercase">{l.passenger.passportNumber}</span>
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-11 shrink-0 md:h-9"
                        onClick={() => setEditing(l)}
                        aria-label={t('line.editLabel', { when, name: l.passenger.fullName })}
                        data-testid="cart-edit"
                      >
                        <Pencil aria-hidden="true" />
                        {t('line.edit')}
                      </Button>
                    </div>

                    {multiSlot != null ? (
                      <OtherTimes
                        trip={l}
                        ownPrice={q?.ticket}
                        max={multiSlot.max}
                        port={slotsPort}
                        testId="cart-other-times"
                        onChange={extras =>
                          change(
                            updateLine(stored, l.id, {
                              alternativeTimes: extras,
                              // a boost and several times do not go together (zinc: priority_unavailable)
                              ...(extras.length > 0 ? { priority: false } : {}),
                            }),
                          )
                        }
                      />
                    ) : isMultiTime(l) ? (
                      // zinc has several times off now, but this trip still lists them: say so and let them go
                      <div className="flex flex-col gap-2" data-testid="cart-other-times-off">
                        <SlotsSummary trip={l} className="bg-sky-soft text-sky-foreground rounded-xl px-3 py-2" />
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-fit"
                          onClick={() => change(updateLine(stored, l.id, { alternativeTimes: [] }))}
                          data-testid="cart-drop-extras"
                        >
                          {tm('dropExtras', { time: f.clock(l.time, { hourCycle: 'h12' }) })}
                        </Button>
                      </div>
                    ) : null}

                    {needsEdit && isMultiTime(l) ? (
                      <p
                        role="alert"
                        className="text-destructive text-sm font-semibold"
                        data-testid="cart-line-problem"
                      >
                        {t('problems.multi_slot_unavailable')}
                      </p>
                    ) : null}

                    {l.canBoost && !isMultiTime(l) ? (
                      <div className="flex items-center justify-between gap-3">
                        <label htmlFor={`${ids}-${l.id}`} className="flex items-center gap-2 text-sm font-medium">
                          <Zap className="size-4" aria-hidden="true" />
                          {t('line.boost')}
                        </label>
                        <Switch
                          id={`${ids}-${l.id}`}
                          checked={l.priority}
                          onCheckedChange={v => change(updateLine(stored, l.id, { priority: v }))}
                          aria-label={t('line.boostLabel', { when, name: l.passenger.fullName })}
                          data-testid="cart-boost"
                        />
                      </div>
                    ) : null}

                    {q ? (
                      <div className="tabular flex flex-col gap-1 text-sm">
                        {q.priorityFee > 0 || l.priority ? (
                          <div className="text-muted-foreground flex justify-between">
                            <span>{t('line.ticket')}</span>
                            <span>{f.money(q.ticket)}</span>
                          </div>
                        ) : null}
                        {l.priority && q.problems.every(p => p !== 'priority_unavailable') ? (
                          <div className="text-muted-foreground flex justify-between">
                            <span>{t('line.boost')}</span>
                            <span>{q.priorityFee === 0 ? t('line.boostFree') : `+${f.money(q.priorityFee)}`}</span>
                          </div>
                        ) : null}
                        <div
                          className="font-display flex justify-between text-lg font-extrabold"
                          data-testid="cart-line-price"
                        >
                          <span className="sr-only">{t('summary.total')}</span>
                          <span aria-hidden="true" />
                          <span>{f.money(q.ticket + q.priorityFee)}</span>
                        </div>
                        {q.problems.map(p => (
                          <p
                            key={p}
                            role="alert"
                            className="text-destructive text-sm font-semibold"
                            data-testid="cart-line-problem"
                          >
                            {t(`problems.${problemKey(p)}`)}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {multiSlot?.party && togetherGroup(stored) != null ? (
              <PartySwitch
                names={togetherGroup(stored)!.map(l => l.passenger.fullName)}
                checked={groupTogether(togetherGroup(stored)!)}
                onChange={on => change(setGroupTogether(stored, togetherGroup(stored)!, on))}
              />
            ) : null}
            {multiSlot?.party && partyGroups(stored).length > 1 ? (
              <p className="bg-muted text-muted-foreground rounded-xl p-3 text-sm" data-testid="party-one-group">
                {tm('party.oneGroup')}
              </p>
            ) : null}
          </div>

          <aside className="flex min-w-0 flex-col gap-4 md:sticky md:top-24">
            <section aria-labelledby={`${ids}-sum`} className="surface p-5">
              <h2 id={`${ids}-sum`} className="border-catch mb-4 border-l-4 pl-3 text-xl font-extrabold">
                {t('summary.title')}
              </h2>
              <dl className="tabular flex flex-col gap-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('trips', { count: lines.length })}</dt>
                  <dd>{quote ? f.money(quote.lines.reduce((a, l) => a + l.ticket, 0)) : '…'}</dd>
                </div>
                {quote && quote.lines.some(l => l.priorityFee > 0) ? (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">{t('line.boost')}</dt>
                    <dd>+{f.money(quote.lines.reduce((a, l) => a + l.priorityFee, 0))}</dd>
                  </div>
                ) : null}
                <div className="font-display flex items-baseline justify-between border-t pt-3 text-2xl font-extrabold">
                  <dt>{t('summary.total')}</dt>
                  <dd data-testid="cart-total" aria-busy={updating || stale}>
                    {quote ? f.money(total) : shown ? f.money(total) : '…'}
                  </dd>
                </div>
              </dl>
              {quoteState.status === 'error' ? (
                <div role="alert" className="mt-3 flex flex-col gap-2 text-sm" data-testid="cart-quote-error">
                  <p className="text-destructive font-medium">{quoteState.problem.message}</p>
                  <Button size="sm" variant="outline" className="w-fit" onClick={() => setRefresh(n => n + 1)}>
                    {t('summary.retry')}
                  </Button>
                </div>
              ) : null}
            </section>

            {method == null ? (
              <p
                className="bg-danger-soft text-danger-soft-foreground rounded-[1.25rem] p-5 text-sm font-medium"
                role="alert"
                data-testid="cart-off"
              >
                {t('pay.off')}
              </p>
            ) : null}

            {methods.card && methods.paynow ? (
              <div
                role="radiogroup"
                aria-label={t('pay.title')}
                className="grid grid-cols-2 gap-2"
                data-testid="cart-pay-method"
                onKeyDown={radioGroupKeyDown}
              >
                <MethodChip
                  active={method === 'card'}
                  onPick={() => setPicked('card')}
                  testId="cart-method-card"
                  icon={
                    onFile ? <CardBrand brand={onFile.brand} /> : <CreditCard className="size-5" aria-hidden="true" />
                  }
                  label={t('pay.card')}
                  detail={
                    onFile ? (
                      <>
                        {brandLabel(onFile.brand) ?? tc('card.fallbackBrand')}{' '}
                        <MaskedNumber last4={onFile.last4} className="whitespace-nowrap" />
                      </>
                    ) : (
                      tx('cardNone')
                    )
                  }
                />
                <MethodChip
                  active={method === 'paynow'}
                  onPick={() => setPicked('paynow')}
                  testId="cart-method-paynow"
                  icon={<QrCode className="size-5" aria-hidden="true" />}
                  label={t('pay.paynow')}
                  detail={t('pay.paynowDetail')}
                />
              </div>
            ) : null}

            {method === 'card' ? (
              <CardPaymentPanel
                sectionRef={cardRef}
                ids={ids}
                onFile={onFile}
                cardDeclined={cardDeclined}
                cardExpiring={cardExpiring}
                reactivating={reactivating}
                onReactivate={reactivate}
                cardSave={cardSave}
                cardError={cardError}
                onBegin={() => {
                  setCardError('');
                  void cardSave.begin(pathHere());
                }}
              />
            ) : null}

            {method === 'paynow' ? (
              <p className="bg-secondary rounded-[1.25rem] p-5 text-sm font-medium" data-testid="cart-paynow-soon">
                {t('pay.paynowSoon')}
              </p>
            ) : null}

            {problemsAny ? (
              <p role="alert" className="text-destructive text-sm font-semibold" data-testid="cart-fix-first">
                {t('pay.fixFirst')}
              </p>
            ) : null}

            <div className="hidden md:block">{reviewButton}</div>
          </aside>
        </div>

        {/* mobile sticky total bar */}
        <div className="pb-safe bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t-2 backdrop-blur-md md:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-muted-foreground text-xs">{t('summary.totalIfSecured')}</span>
              <span className="font-display tabular text-2xl leading-none font-extrabold" data-testid="cart-total-bar">
                {quote ? f.money(total) : '…'}
              </span>
            </div>
            <div className="w-44 shrink-0">{reviewButton}</div>
          </div>
        </div>

        <PassengerEditDialog
          line={editing}
          passengers={passengers}
          onClose={() => setEditing(null)}
          onSave={(id, passenger) => {
            change(updateLine(stored, id, { passenger }));
            setEditing(null);
          }}
        />
      </div>
      {confirmDialog}
    </>
  );
}
