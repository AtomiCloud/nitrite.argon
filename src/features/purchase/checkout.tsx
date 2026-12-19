'use client';
import { ArrowLeft, CreditCard, ShieldCheck, ShoppingCart, TrainFront, Wallet, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/use-format';
import { track } from '@/lib/analytics';
import type { CostSummary, PassengerSummary, PriorityEligibility } from './model';
import { priceQuote } from './quote';
import { brand } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { CardBrand, MaskedNumber } from '@/features/cards/card-brand';
import { brandLabel, cardExpiresBefore, isOnFile } from '@/features/cards/display';
import type { SavedCard } from '@/features/cards/model';
import { pathHere, useCardSave } from '@/features/cards/use-card-save';
import type { CardApi } from '@/features/cards/api';
import type { AirwallexEnv } from '@/lib/env.shared';
import { problemMessage } from '@/lib/api/problem';
import { startNavProgress } from '@/lib/loading';
import { ReleaseNotice } from '@/features/schedules/release-badge';
import { schedulesHref, type Direction } from '@/features/schedules/query';
import { AddedToCartDialog } from '@/features/cart/added-dialog';
import { cartApi, type CartPort } from '@/features/cart/api';
import { CartConfirmDialog, type CartConfirming } from '@/features/cart/confirm-dialog';
import { OtherTimes } from '@/features/multislot/other-times';
import type { SlotChipsPort } from '@/features/multislot/chips-api';
import { type MultiSlotOffer } from '@/features/multislot/times';
import { problemKey } from '@/features/cart/line-view';
import type { CartLine } from '@/features/cart/model';
import { addLine, newLineId, readCart, writeCart } from '@/features/cart/store';
import { purchaseApi } from './api';
import { ConfirmDialog } from './confirm-dialog';
import { MethodChip } from './method-chip';
import { CardPaymentPanel } from './card-payment-panel';
import { PASSENGER_FIELDS, PassengerFields } from './passenger-fields';
import { PriceSummary, PriceSummarySheet } from './price-summary-sheet';
import {
  fromZincDateString,
  toZincDateString,
  validatePassenger,
  type PassengerDraft,
  type PassengerField,
  type PassengerInput,
} from './schema';
import { canAfford } from './submit';
import { effectiveMethod, type PayMethod, type PaymentOptions } from './payment-options';
import { radioGroupKeyDown } from '@/components/radio-keys';

export interface CheckoutProps {
  query: { date: string; time: string; direction: Direction; userId: string };
  passengers: PassengerSummary[];
  cost: CostSummary;
  eligibility: PriorityEligibility;
  awaitingRelease: boolean;
  wallet: number;
  /** zinc Payment/features walletTopUp: with top-up off there is no "Deposit now" */
  canDeposit?: boolean;
  /** which ways to pay zinc allows here (card-only when the wallet flags are off) */
  options: PaymentOptions;
  /** the signed-in user's card, or null; only read when the card is an option */
  card?: SavedCard | null;
  /** Airwallex env for the inline save-card form ('fake' shows the test form) */
  airwallexEnv?: AirwallexEnv;
  /** several trips in one checkout: set when zinc has it on and this booking is for the signed-in user */
  cart?: { userId: string; max: number } | null;
  /** several times for this trip (zinc multiSlot, paid by card); null/absent = hidden entirely */
  multiSlot?: MultiSlotOffer | null;
  /** injectable for tests */
  slotsPort?: SlotChipsPort;
  cartPort?: CartPort;
  /** injectable for tests */
  cardApi?: CardApi;
  /** when the server rendered this (changes on every refresh): the server's card then wins over the local one */
  loadedAt?: number;
}

const EMPTY: PassengerDraft = { fullName: '', gender: '', passportNumber: '', passportExpiry: null };
const FIELDS = PASSENGER_FIELDS;

/**
 * Checkout for one departure (Mobbin refs: Klook "Complete booking" with
 * saved-passenger chips, Turo/Klook price summary + sticky total bar,
 * DoorDash-style review before paying). Logic is argon's purchase page:
 * same validation, same balance gate (price + priority fee), the quote is
 * frozen when the confirmation opens and re-checked before buying.
 */
export function Checkout({
  query,
  passengers,
  cost,
  eligibility,
  awaitingRelease,
  wallet,
  canDeposit = true,
  options,
  card: initialCard = null,
  cart = null,
  multiSlot = null,
  slotsPort,
  cartPort,
  airwallexEnv = 'demo',
  cardApi,
  loadedAt = 0,
}: CheckoutProps) {
  const t = useTranslations('bookings.purchase');
  const tf = useTranslations('flow');
  const tp = useTranslations('bookingActions.priority');
  const tc = useTranslations('cards');
  const tx = useTranslations('purchaseFlow');
  const tcart = useTranslations('cart');
  const tm = useTranslations('purchaseFlow.multiSlot');
  const tpur = useTranslations('bookingActions.purchase');
  const tBusy = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();
  const ids = useId();

  const travelDate = useMemo(() => fromZincDateString(query.date) ?? new Date(), [query.date]);
  const messages = {
    fullNameMin: t('fullNameMin'),
    fullNameMax: t('fullNameMax'),
    fullNameRegex: t('fullNameRegex'),
    passportNumberRegex: t('passportNumberRegex'),
    passportNumberMin: t('passportNumberMin'),
    passportNumberMax: t('passportNumberMax'),
    passportExpiryMin: t('passportExpiryMin'),
    gender: tf('genderRequired'),
  };

  const [draft, setDraft] = useState<PassengerDraft>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<PassengerField, boolean>>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [save, setSave] = useState(false);
  const [priorityOptIn, setPriorityOptIn] = useState(false);
  // other times for this trip (several times: paid by card, one ticket, no boost)
  const [extras, setExtras] = useState<string[]>([]);
  const multi = multiSlot != null && extras.length > 0;
  const [multiConfirm, setMultiConfirm] = useState<CartConfirming | null>(null);
  const [slotProblems, setSlotProblems] = useState<string[]>([]);
  const [quoting, setQuoting] = useState(false);
  const quoteSeq = useRef(0);
  // what the quote and the confirmation were made for, and whether the customer wanted the passenger saved
  const [multiKey, setMultiKey] = useState('');
  const [multiSave, setMultiSave] = useState(false);
  const [confirming, setConfirming] = useState<{
    passenger: PassengerInput;
    cost: number;
    quote: string;
    method: PayMethod;
  } | null>(null);
  const fieldRefs = useRef<Partial<Record<PassengerField, HTMLElement | null>>>({});
  const walletRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<PayMethod | null>(options.initial);
  // the server can change what is allowed (a flag switched off, ...) while this page stays open: follow it
  const method = multi && options.card ? 'card' : effectiveMethod(picked, options);
  const [card, setCard] = useState<SavedCard | null>(initialCard);
  // the card on the server changed (the page refreshed after a removal or a replacement): the server wins over
  // what this page remembers, otherwise a removed card keeps enabling Review until a full reload
  // (keyed on the render time, not the card: two refreshes that both say "no card" must still drop a card this
  // page saved inline in between)
  const [seenLoad, setSeenLoad] = useState(loadedAt);
  if (loadedAt !== seenLoad) {
    setSeenLoad(loadedAt);
    setCard(initialCard);
  }
  const [reactivating, setReactivating] = useState(false);
  const [cardError, setCardError] = useState('');
  // saving a card leaves for Airwallex's hosted page and returns to /payment-methods, which offers "continue booking"
  const cardSave = useCardSave({ env: airwallexEnv, api: cardApi });
  const onFile = isOnFile(card) ? card : null;
  // leaving the card method drops a half-started setup (the fake test form), so coming back starts clean
  const resetCard = cardSave.reset;
  const resetRef = useRef(resetCard);
  useEffect(() => {
    resetRef.current = resetCard;
  });
  useEffect(() => {
    if (method !== 'card') resetRef.current();
  }, [method]);
  function pick(m: PayMethod) {
    // several times are paid by card only: the wallet stays unpicked while they are listed
    if (multi && m === 'wallet') return;
    setPicked(m);
  }

  // coming back to this tab refetches the server's view (flags, saved card): the page props are only a snapshot
  useEffect(() => {
    let last = 0;
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 10_000) return;
      last = Date.now();
      router.refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  // an Active card that will have expired by the trip cannot buy it: ask for a new one
  const cardExpiring = onFile?.status === 'Active' && cardExpiresBefore(onFile, travelDate);
  const cardReady = onFile?.status === 'Active' && !cardExpiring;
  const cardDeclined = onFile?.status === 'Invalid';

  // Revalidates on every render, so a language switch re-renders the errors
  // in the new language (argon AC5) and live price refreshes never reset input.
  const validation = validatePassenger(draft, travelDate, messages);
  const errors = validation.ok ? {} : validation.errors;
  const shownError = (k: PassengerField) => (touched[k] ? errors[k] : undefined);
  // a field the customer has filled that passes the rules shows a check inside it (Mobbin ref: Tripadvisor checkout)
  const isValid = (k: 'fullName' | 'passportNumber') => touched[k] === true && !errors[k] && draft[k].length > 0;

  // a null fee (percent rule, unknowable pre-booking) hides the opt-in
  // a boost is offered on a card checkout too: the purchase sends the fee the customer approved and zinc refuses the
  // boost (nothing charged) if the fee is different by then, e.g. a free boost that turned paid
  const byCard = method === 'card';
  const boostable = eligibility.eligible && eligibility.fee != null;
  // a boost and several times do not go together (zinc: priority_unavailable)
  const priorityOffered = boostable && !multi;
  const priorityFee = priorityOptIn && priorityOffered ? (eligibility.fee ?? 0) : 0;
  const total = cost.final + priorityFee;
  // the wallet gate only applies to a wallet purchase: a card is charged later, when the seat is secured
  const affordable = byCard || canAfford(wallet, cost.final, priorityFee);
  const quote = priceQuote(cost);
  const canSave = passengers.every(p => p.passportNumber !== draft.passportNumber);
  const saving = save && canSave;
  // everything a several-times quote is an answer to: the passenger, the trip, its times and the flags. When any of
  // it changes, a quote still on its way (or a confirmation made from it) is for an old question and is dropped.
  const inputKey = JSON.stringify([
    validation.ok ? validation.value : null,
    query,
    extras,
    multi,
    multiSlot?.max ?? 0,
    cart?.userId ?? null,
    // the "save this passenger" choice is part of what was approved: changing it asks for a new review
    saving,
  ]);
  useEffect(() => {
    quoteSeq.current += 1;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuoting(false);
  }, [inputKey]);
  const walletShort = !canAfford(wallet, cost.final, priorityFee);
  const summary = (
    <PriceSummary
      cost={cost}
      priority={
        priorityOptIn && priorityOffered ? { free: eligibility.free === true, fee: eligibility.fee ?? 0 } : null
      }
      total={total}
      bookingCostLabel={t('bookingCost')}
    />
  );

  const from = query.direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb;
  const to = query.direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands;

  function update<K extends PassengerField>(k: K, v: PassengerDraft[K]) {
    setDraft(d => ({ ...d, [k]: v }));
    setTouched(s => ({ ...s, [k]: true }));
    setSelected(null);
  }

  function choose(p: PassengerSummary | null) {
    if (p == null) {
      setDraft(EMPTY);
      setTouched({});
      setSelected(null);
    } else {
      setDraft({
        fullName: p.fullName,
        gender: p.gender,
        passportNumber: p.passportNumber,
        passportExpiry: fromZincDateString(p.passportExpiry),
      });
      setTouched({ fullName: true, gender: true, passportNumber: true, passportExpiry: true });
      setSelected(p.id);
    }
    setSave(false);
  }

  function review() {
    track('Trigger Buy');
    if (method == null) return;
    if (!validation.ok) {
      setTouched({ fullName: true, gender: true, passportNumber: true, passportExpiry: true });
      const first = FIELDS.find(k => errors[k]);
      if (first) fieldRefs.current[first]?.focus();
      return;
    }
    if (byCard && !cardReady) {
      // no usable card yet: show the card step (adding one leaves the site, so it is the customer's own click)
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (multi) {
      void reviewMulti(validation.value);
      return;
    }
    if (!affordable || quote.length === 0) {
      walletRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Freeze exactly what the customer is approving; a live refresh behind
    // the dialog must not silently replace it.
    setConfirming({ passenger: validation.value, cost: cost.final, quote, method });
  }

  /** this trip as one cart line (the same shape the cart submits) */
  function asLine(v: PassengerInput, id: string): CartLine {
    return {
      id,
      date: query.date,
      time: query.time,
      direction: query.direction,
      passenger: {
        fullName: v.fullName,
        gender: v.gender,
        passportNumber: v.passportNumber,
        passportExpiry: toZincDateString(v.passportExpiry),
      },
      priority: false,
      canBoost: boostable,
      alternativeTimes: extras,
    };
  }

  /** several times are booked through zinc's quote-lines / submit-lines (one line): price it, then confirm */
  async function reviewMulti(v: PassengerInput) {
    if (cart == null || quoting) return;
    const mine = ++quoteSeq.current;
    setQuoting(true);
    setSlotProblems([]);
    const line = asLine(v, newLineId());
    const asked = inputKey;
    const r = await (cartPort ?? cartApi()).quote(cart.userId, [line], tcart('summary.quoteFailed'));
    // the passenger, the trip or the flags changed while zinc was answering: that answer is for an old question
    if (mine !== quoteSeq.current) return;
    setQuoting(false);
    if (!r.ok) {
      toast.error(problemMessage(r.problem));
      return;
    }
    const q = r.data.lines[0];
    if (q == null || q.problems.length > 0) {
      setSlotProblems(q?.problems ?? ['other']);
      return;
    }
    setMultiKey(asked);
    setMultiSave(saving);
    setMultiConfirm({
      lines: [line],
      costs: [q.cost],
      total: r.data.total,
      totalAmount: r.data.totalAmount,
      method: 'card',
    });
  }

  // how many trips the cart holds right after this one was added (opens the "added" sheet)
  const [added, setAdded] = useState<number | null>(null);

  function addToCart() {
    if (cart == null) return;
    if (!validation.ok) {
      setTouched({ fullName: true, gender: true, passportNumber: true, passportExpiry: true });
      const first = FIELDS.find(k => errors[k]);
      if (first) fieldRefs.current[first]?.focus();
      return;
    }
    const v = validation.value;
    const r = addLine(
      readCart(cart.userId),
      {
        date: query.date,
        time: query.time,
        direction: query.direction,
        passenger: {
          fullName: v.fullName,
          gender: v.gender,
          passportNumber: v.passportNumber,
          passportExpiry: toZincDateString(v.passportExpiry),
        },
        priority: priorityOptIn && priorityOffered,
        canBoost: boostable,
        ...(multi ? { alternativeTimes: extras } : {}),
      },
      cart.max,
      newLineId(),
    );
    if (!r.ok) {
      toast.error(r.reason === 'duplicate' ? tcart('add.duplicate') : tcart('add.full', { max: cart.max }));
      return;
    }
    if (!writeCart(cart.userId, r.lines)) {
      toast.error(tcart('add.saveFailed'));
      return;
    }
    track('Add To Cart');
    setAdded(r.lines.length);
  }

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

  const reviewButton = (
    <Button
      size="lg"
      variant="catch"
      className="w-full md:w-full"
      onClick={review}
      data-testid="review"
      disabled={method == null}
      // loading-capable only while several times are priced: the ordinary review button is unchanged
      loading={multi ? quoting : undefined}
      loadingLabel={multi ? tBusy('loading') : undefined}
    >
      {byCard ? tf('reviewBook') : tf('review')}
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-32 md:pt-8 md:pb-12">
      <Link
        href={schedulesHref(query.date, query.direction)}
        className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {tf('change')}
      </Link>
      <h1 className="page-enter mt-1 mb-7 text-4xl leading-none font-extrabold md:text-6xl">{tf('checkout')}</h1>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_22rem] md:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {/* trip */}
          <section aria-labelledby={`${ids}-trip`} className="surface p-5">
            <h2 id={`${ids}-trip`} className="sr-only">
              {tf('yourTrip')}
            </h2>
            <div className="flex items-start gap-4">
              <span className="bg-primary text-primary-foreground flex size-12 shrink-0 -rotate-3 items-center justify-center rounded-xl shadow-[0_3px_0_0_var(--primary-deep)]">
                <TrainFront className="size-5" aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-muted-foreground text-sm">
                  {f.calendarDate(travelDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
                <p
                  className="font-display tabular text-3xl leading-none font-extrabold md:text-4xl"
                  data-testid="trip-time"
                >
                  {f.clock(query.time, { hourCycle: 'h12' })}
                </p>
                <p className="font-display text-lg font-bold" data-testid="trip-route">
                  {from} <span aria-hidden="true">→</span>
                  <span className="sr-only">{tf('to')}</span> {to}
                </p>
              </div>
            </div>
            {awaitingRelease ? (
              <div className="mt-4">
                <ReleaseNotice />
              </div>
            ) : null}
            {multiSlot != null && cart != null ? (
              <div className="mt-4 border-t pt-4">
                <OtherTimes
                  trip={{ date: query.date, direction: query.direction, time: query.time, alternativeTimes: extras }}
                  ownPrice={cost.final}
                  max={multiSlot.max}
                  port={slotsPort}
                  onChange={next => {
                    setExtras(next);
                    setSlotProblems([]);
                    // several times are paid by card, with no boost
                    if (next.length > 0) {
                      setPicked('card');
                      setPriorityOptIn(false);
                    }
                  }}
                />
                {multi && boostable ? (
                  <p className="text-muted-foreground mt-2 text-sm" data-testid="slots-no-boost">
                    {tm('noBoost')}
                  </p>
                ) : null}
                {multi && options.wallet ? (
                  <p className="text-muted-foreground mt-2 text-sm" data-testid="slots-card-only">
                    {tm('cardOnly')}
                  </p>
                ) : null}
                {slotProblems.length > 0 ? (
                  <ul className="mt-3 flex flex-col gap-1" data-testid="slots-problems">
                    {slotProblems.map(p => (
                      <li key={p} role="alert" className="text-destructive text-sm font-semibold">
                        {tcart(`problems.${problemKey(p)}`)}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* passenger */}
          <section aria-labelledby={`${ids}-pax`} className="surface flex flex-col gap-4 p-5">
            <h2 id={`${ids}-pax`} className="border-catch border-l-4 pl-3 text-xl font-extrabold">
              {t('passengerDetails')}
            </h2>

            <PassengerFields
              ids={ids}
              passengers={passengers}
              selected={selected}
              onChoose={choose}
              draft={draft}
              onUpdate={update}
              shownError={shownError}
              isValid={isValid}
              fieldRef={k => el => {
                fieldRefs.current[k] = el;
              }}
              travelDate={travelDate}
              save={canSave ? { checked: save, onChange: setSave } : undefined}
            />
          </section>

          {priorityOffered ? (
            <section className="surface p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="bg-warning-soft text-warning-soft-foreground flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <Zap className="size-5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`${ids}-prio`} className="text-base font-semibold">
                      {t('priorityTitle')}
                    </Label>
                    <p className="text-muted-foreground text-sm">
                      {eligibility.free === true
                        ? t('priorityBodyFree')
                        : t('priorityBody', { fee: f.money(eligibility.fee ?? 0) })}
                    </p>
                    {eligibility.slotsLeft != null && eligibility.slotCap != null ? (
                      <p className="text-muted-foreground text-sm">
                        {tp('slotsLeft', { left: eligibility.slotsLeft, cap: eligibility.slotCap })}
                      </p>
                    ) : null}
                  </div>
                </div>
                <Switch id={`${ids}-prio`} checked={priorityOptIn} onCheckedChange={setPriorityOptIn} />
              </div>
            </section>
          ) : null}
          {cart != null ? (
            <section className="surface flex flex-col gap-3 p-5" data-testid="cart-offer">
              <p className="text-muted-foreground text-sm">{tcart('add.hint')}</p>
              <Button size="lg" variant="outline" className="w-full" onClick={addToCart} data-testid="add-to-cart">
                <ShoppingCart aria-hidden="true" />
                {tcart('add.button')}
              </Button>
            </section>
          ) : null}
        </div>

        {/* summary column (sticky on desktop) */}
        <aside className="flex min-w-0 flex-col gap-4 md:sticky md:top-24">
          <section aria-labelledby={`${ids}-sum`} className="surface p-5">
            <h2 id={`${ids}-sum`} className="border-catch mb-4 border-l-4 pl-3 text-xl font-extrabold">
              {tf('priceSummary')}
            </h2>
            {summary}
          </section>

          {method == null ? (
            <p
              className="bg-danger-soft text-danger-soft-foreground rounded-[1.25rem] p-5 text-sm font-medium"
              role="alert"
              data-testid="booking-off"
            >
              {t('bookingOff')}
            </p>
          ) : null}

          {options.card && options.wallet ? (
            <div
              role="radiogroup"
              aria-label={t('payHow')}
              className="grid grid-cols-2 gap-2"
              data-testid="pay-method"
              onKeyDown={radioGroupKeyDown}
            >
              <MethodChip
                active={method === 'card'}
                onPick={() => pick('card')}
                testId="method-card"
                icon={
                  onFile ? <CardBrand brand={onFile.brand} /> : <CreditCard className="size-5" aria-hidden="true" />
                }
                label={t('methodCard')}
                detail={
                  onFile ? (
                    <>
                      {brandLabel(onFile.brand) ?? tc('card.fallbackBrand')}{' '}
                      {/* the digits that identify the card never wrap or clip: the brand name gives way instead */}
                      <MaskedNumber last4={onFile.last4} className="whitespace-nowrap" />
                    </>
                  ) : (
                    tx('cardNone')
                  )
                }
              />
              <MethodChip
                active={method === 'wallet'}
                onPick={() => pick('wallet')}
                testId="method-wallet"
                // several times are paid by card only
                disabled={multi}
                icon={<Wallet className="size-5" aria-hidden="true" />}
                label={t('methodWallet')}
                warn={walletShort}
                detail={
                  walletShort
                    ? tx('walletShort', { amount: f.money(total - wallet) })
                    : tx('walletBalance', { amount: f.money(wallet) })
                }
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

          {method === 'wallet' ? (
            <div
              ref={walletRef}
              className={cn(
                'flex flex-col gap-2 rounded-[1.25rem] p-5',
                affordable
                  ? 'bg-sun/50 text-foreground dark:bg-sun/15'
                  : 'bg-danger-soft text-danger-soft-foreground ring-destructive/40 ring-2',
              )}
              data-testid="wallet-card"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Wallet className="size-4" aria-hidden="true" />
                  {t('yourBalance')}
                </span>
                <span className="font-display tabular text-2xl font-extrabold">{f.money(wallet)}</span>
              </div>
              {affordable ? (
                <p className="text-muted-foreground text-sm">
                  {tf('balanceAfter', { amount: f.money(wallet - total) })}
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2" role="alert">
                  <p className="text-sm font-medium">
                    {t('insufficientBalance')} · {tf('shortBy', { amount: f.money(total - wallet) })}
                  </p>
                  {canDeposit ? (
                    <Button asChild size="sm" variant="outline" className="bg-card text-foreground">
                      <Link href="/wallets/deposit" onClick={() => track('Deposit')}>
                        {t('depositNow')}
                      </Link>
                    </Button>
                  ) : null}
                </div>
              )}
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                {tf('paidFromWallet')}
              </p>
            </div>
          ) : null}

          <div className="hidden md:block">{reviewButton}</div>
        </aside>
      </div>

      {/* mobile sticky total bar */}
      <div className="pb-safe bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t-2 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <PriceSummarySheet
            caption={byCard ? tf('totalIfSecured') : tf('total')}
            total={f.money(total)}
            summary={summary}
          />
          {/* the CTA keeps its own width, so a long disclosure (Malay, Chinese) wraps under the total instead of under the button */}
          <div className="w-44 shrink-0">{reviewButton}</div>
        </div>
      </div>

      <AddedToCartDialog
        count={added}
        onClose={() => setAdded(null)}
        anotherHref={schedulesHref(query.date, query.direction)}
      />

      <CartConfirmDialog
        open={multiConfirm != null}
        onOpenChange={open => {
          if (!open) setMultiConfirm(null);
        }}
        confirming={multiConfirm}
        userId={cart?.userId ?? query.userId}
        valid={multiConfirm == null || (multi && cardReady && multiKey === inputKey)}
        // an unresolved earlier attempt is re-sent exactly, whatever is typed in the form now: only the card matters
        retryValid={cardReady}
        afterBooked={
          multiSave
            ? async lines => {
                const p = lines[0]?.passenger;
                if (p == null || cart == null) return;
                const saved = await purchaseApi().savePassenger(cart.userId, p, tpur('createPassengerError'));
                if (!saved.ok) toast.warning(tpur('createPassengerError'));
              }
            : undefined
        }
        onChanged={() => {
          setMultiConfirm(null);
          router.refresh();
        }}
        onResolved={() => setMultiConfirm(null)}
        port={cartPort}
      />

      <ConfirmDialog
        open={confirming != null}
        onOpenChange={open => {
          if (!open) setConfirming(null);
        }}
        confirming={confirming}
        query={query}
        travelDate={travelDate}
        from={from}
        to={to}
        save={saving}
        priority={priorityOptIn && priorityOffered}
        priorityFee={priorityFee}
        valid={confirming == null || (confirming.method === method && (byCard ? cardReady : affordable))}
        onPriceChanged={() => {
          setConfirming(null);
          router.refresh();
        }}
        onDone={(bookingId, priority) => {
          if (priority === 'failed') toast.error(tp('failedAfterPurchase'));
          if (priority === 'price-changed') toast.warning(tp('priceChangedAfterPurchase'));
          try {
            sessionStorage.setItem(
              `purchase:${bookingId}`,
              JSON.stringify({ name: confirming?.passenger.fullName, passport: confirming?.passenger.passportNumber }),
            );
          } catch {
            // storage can be unavailable (private mode); the success page copes
          }
          const q = new URLSearchParams({ ...query, booking: bookingId, method: confirming?.method ?? 'wallet' });
          startNavProgress();
          router.push(`/bookings/purchase/success?${q}`);
        }}
      />
    </div>
  );
}
