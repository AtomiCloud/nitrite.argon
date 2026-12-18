'use client';
import {
  ArrowLeft,
  CircleCheck,
  CreditCard,
  Plus,
  ShieldCheck,
  TrainFront,
  UserRound,
  Wallet,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Checkbox } from '@/components/ui/checkbox';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useFormat } from '@/hooks/use-format';
import { fromPickerDate, toPickerDate } from '@/lib/time/date-picker';
import { track } from '@/lib/analytics';
import type { CostSummary, PassengerSummary, PriorityEligibility } from './model';
import { priceQuote } from './quote';
import { brand } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { CardEntryPanel } from '@/features/cards/card-entry-panel';
import { CardBrand, MaskedNumber } from '@/features/cards/card-brand';
import { brandLabel, cardExpiresBefore, expiryLabel, isOnFile } from '@/features/cards/display';
import type { SavedCard } from '@/features/cards/model';
import { pathHere, useCardSave } from '@/features/cards/use-card-save';
import type { CardApi } from '@/features/cards/api';
import type { AirwallexEnv } from '@/lib/env.shared';
import { problemMessage } from '@/lib/api/problem';
import { startNavProgress } from '@/lib/loading';
import { ReleaseNotice } from '@/features/schedules/release-badge';
import { schedulesHref, type Direction } from '@/features/schedules/query';
import { ConfirmDialog } from './confirm-dialog';
import { PriceSummary, PriceSummarySheet } from './price-summary-sheet';
import {
  fromZincDateString,
  minPassportExpiry,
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
  /** injectable for tests */
  cardApi?: CardApi;
  /** when the server rendered this (changes on every refresh): the server's card then wins over the local one */
  loadedAt?: number;
}

const EMPTY: PassengerDraft = { fullName: '', gender: '', passportNumber: '', passportExpiry: null };
const FIELDS: PassengerField[] = ['fullName', 'passportNumber', 'passportExpiry', 'gender'];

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
  airwallexEnv = 'demo',
  cardApi,
  loadedAt = 0,
}: CheckoutProps) {
  const t = useTranslations('bookings.purchase');
  const tf = useTranslations('flow');
  const tfields = useTranslations('fields');
  const tp = useTranslations('bookingActions.priority');
  const tc = useTranslations('cards');
  const tx = useTranslations('purchaseFlow');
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
  const method = effectiveMethod(picked, options);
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
  const priorityOffered = eligibility.eligible && eligibility.fee != null;
  const priorityFee = priorityOptIn && priorityOffered ? (eligibility.fee ?? 0) : 0;
  const total = cost.final + priorityFee;
  // the wallet gate only applies to a wallet purchase: a card is charged later, when the seat is secured
  const affordable = byCard || canAfford(wallet, cost.final, priorityFee);
  const quote = priceQuote(cost);
  const canSave = passengers.every(p => p.passportNumber !== draft.passportNumber);
  const saving = save && canSave;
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
    if (!affordable || quote.length === 0) {
      walletRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Freeze exactly what the customer is approving; a live refresh behind
    // the dialog must not silently replace it.
    setConfirming({ passenger: validation.value, cost: cost.final, quote, method });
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
          </section>

          {/* passenger */}
          <section aria-labelledby={`${ids}-pax`} className="surface flex flex-col gap-4 p-5">
            <h2 id={`${ids}-pax`} className="border-catch border-l-4 pl-3 text-xl font-extrabold">
              {t('passengerDetails')}
            </h2>

            {passengers.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="text-muted-foreground text-sm font-medium">{tf('savedPassengers')}</span>
                <div
                  role="radiogroup"
                  aria-label={tf('savedPassengers')}
                  className="-mx-1 flex scrollbar-none gap-2 overflow-x-auto px-1 py-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected == null}
                    onClick={() => choose(null)}
                    className={chip(selected == null)}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    {tf('newPassenger')}
                  </button>
                  {passengers.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={selected === p.id}
                      onClick={() => choose(p)}
                      className={chip(selected === p.id)}
                    >
                      <UserRound className="size-4" aria-hidden="true" />
                      <span className="max-w-[12rem] truncate">{p.fullName}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <Field id={`${ids}-name`} label={tfields('fullName')} error={shownError('fullName')}>
              <div className="relative">
                <Input
                  id={`${ids}-name`}
                  ref={el => {
                    fieldRefs.current.fullName = el;
                  }}
                  autoComplete="name"
                  autoCapitalize="characters"
                  enterKeyHint="next"
                  placeholder={t('fullNamePlaceholder')}
                  value={draft.fullName}
                  aria-invalid={shownError('fullName') ? true : undefined}
                  aria-describedby={shownError('fullName') ? `${ids}-name-err` : undefined}
                  onChange={e => update('fullName', e.target.value)}
                  className="h-12 pr-10 text-base"
                />
                <ValidMark show={isValid('fullName')} label={tx('fieldOk')} />
              </div>
            </Field>

            <Field id={`${ids}-pp`} label={tfields('passportNumber')} error={shownError('passportNumber')}>
              <div className="relative">
                <Input
                  id={`${ids}-pp`}
                  ref={el => {
                    fieldRefs.current.passportNumber = el;
                  }}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder={t('passportNumberPlaceholder')}
                  value={draft.passportNumber}
                  aria-invalid={shownError('passportNumber') ? true : undefined}
                  aria-describedby={shownError('passportNumber') ? `${ids}-pp-err` : undefined}
                  onChange={e => update('passportNumber', e.target.value.trim())}
                  className="h-12 pr-10 text-base uppercase"
                />
                <ValidMark show={isValid('passportNumber')} label={tx('fieldOk')} />
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Field
                id={`${ids}-exp`}
                label={t('passportExpiry')}
                hint={tf('passportExpiryHelp')}
                error={shownError('passportExpiry')}
              >
                <DatePicker
                  id={`${ids}-exp`}
                  labelId={`${ids}-exp-label`}
                  ref={el => {
                    fieldRefs.current.passportExpiry = el;
                  }}
                  size="lg"
                  value={draft.passportExpiry ? fromPickerDate(draft.passportExpiry) : undefined}
                  placeholder={tf('passportExpiryPick')}
                  min={fromPickerDate(minPassportExpiry(travelDate))}
                  max={fromPickerDate(new Date(travelDate.getFullYear() + 30, 11, 31))}
                  aria-invalid={shownError('passportExpiry') ? true : undefined}
                  aria-describedby={shownError('passportExpiry') ? `${ids}-exp-err` : `${ids}-exp-hint`}
                  onChange={d => update('passportExpiry', d ? toPickerDate(d) : null)}
                />
              </Field>

              <Field id={`${ids}-gender`} label={tfields('gender')} error={shownError('gender')}>
                <ToggleGroup
                  id={`${ids}-gender`}
                  type="single"
                  variant="outline"
                  value={draft.gender}
                  onValueChange={v => update('gender', v)}
                  aria-invalid={shownError('gender') ? true : undefined}
                  className="h-12"
                  ref={el => {
                    fieldRefs.current.gender = el;
                  }}
                >
                  <ToggleGroupItem value="M" aria-label={t('male')} className="h-12 w-16 text-base">
                    M
                  </ToggleGroupItem>
                  <ToggleGroupItem value="F" aria-label={t('female')} className="h-12 w-16 text-base">
                    F
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>
            </div>

            {canSave ? (
              <label htmlFor={`${ids}-save`} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <Checkbox id={`${ids}-save`} checked={save} onCheckedChange={v => setSave(v === true)} />
                {t('savePassenger')}
              </label>
            ) : null}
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
            <section
              ref={cardRef}
              aria-labelledby={`${ids}-card`}
              className="surface flex flex-col gap-3 p-5"
              data-testid="card-payment"
            >
              <h2 id={`${ids}-card`} className="border-catch border-l-4 pl-3 text-xl font-extrabold">
                {t('payHow')}
              </h2>

              {cardDeclined && onFile ? (
                <div
                  role="alert"
                  data-testid="checkout-card-declined"
                  className="bg-danger-soft text-danger-soft-foreground flex flex-col gap-2 rounded-xl p-3 text-sm font-medium"
                >
                  <p>{t('cardDeclined')}</p>
                  {onFile.canReactivate ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="bg-card text-foreground w-fit"
                      loading={reactivating}
                      loadingLabel={tc('invalid.reactivating')}
                      onClick={reactivate}
                    >
                      {tc('invalid.reactivate')}
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {cardExpiring ? (
                <p
                  role="alert"
                  data-testid="checkout-card-expiring"
                  className="bg-danger-soft text-danger-soft-foreground rounded-xl p-3 text-sm font-medium"
                >
                  {t('cardExpiresBeforeTrip')}
                </p>
              ) : null}

              {onFile ? (
                <div
                  className="bg-secondary flex items-center gap-3 rounded-xl py-1.5 pr-1.5 pl-3"
                  data-testid="checkout-card"
                  role="group"
                  aria-label={tx('cardRowLabel')}
                >
                  <CardBrand brand={onFile.brand} />
                  <span className="flex min-w-0 flex-1 flex-col text-sm font-medium">
                    <span className="truncate">
                      {brandLabel(onFile.brand) ?? tc('card.fallbackBrand')} <MaskedNumber last4={onFile.last4} />
                    </span>
                    {expiryLabel(onFile.expMonth, onFile.expYear) ? (
                      <span className="text-muted-foreground text-xs font-normal">
                        {tc('card.expires', { date: expiryLabel(onFile.expMonth, onFile.expYear) ?? '' })}
                      </span>
                    ) : null}
                  </span>
                  {cardSave.phase === 'idle' ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-11 shrink-0 md:h-9"
                      aria-label={t('changeCard')}
                      onClick={() => {
                        setCardError('');
                        void cardSave.begin(pathHere());
                      }}
                      data-testid="checkout-add-card"
                    >
                      {tx('change')}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm" data-testid="checkout-card-needed">
                  {t('cardNeeded')}
                </p>
              )}

              <CardEntryPanel save={cardSave} bare />

              {cardSave.phase === 'idle' && onFile == null ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="catch"
                    onClick={() => {
                      setCardError('');
                      void cardSave.begin(pathHere());
                    }}
                    data-testid="checkout-add-card"
                  >
                    {tc('actions.add')}
                  </Button>
                </div>
              ) : null}

              {cardSave.error || cardError ? (
                <p role="alert" className="text-destructive text-sm" data-testid="checkout-card-error">
                  {cardSave.error || cardError}
                </p>
              ) : null}

              <p className="flex items-start gap-1.5 text-sm font-semibold" data-testid="nothing-charged-now">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {t('cardNothingNow')}
              </p>
              <p className="text-muted-foreground text-xs">{t('cardWhen')}</p>
            </section>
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

function chip(active: boolean) {
  return cn(
    'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold transition-[transform,background-color] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
    active
      ? 'border-ink bg-sun text-sun-foreground shadow-pop-sm -rotate-1'
      : 'bg-card hover:bg-secondary hover:-translate-y-0.5',
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label id={`${id}-label`} htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error ? (
        <FieldError id={`${id}-err`}>{error}</FieldError>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Card / Wallet as a radio chip: a 20px radio, the label, and a second line saying what it means (Mobbin refs: Airbnb method sheet, Gojek payment picker). */
function MethodChip({
  active,
  onPick,
  testId,
  icon,
  label,
  detail,
  warn = false,
}: {
  active: boolean;
  onPick: () => void;
  testId: string;
  icon: React.ReactNode;
  label: string;
  detail: React.ReactNode;
  /** the detail line is a problem (a short wallet) */
  warn?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      tabIndex={active ? 0 : -1}
      onClick={onPick}
      data-testid={testId}
      className={cn(
        'focus-visible:outline-ink flex min-h-14 min-w-0 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
        active ? 'border-ink bg-sun text-sun-foreground shadow-pop-sm' : 'bg-card hover:bg-secondary',
      )}
    >
      <span
        aria-hidden="true"
        data-testid={`${testId}-radio`}
        className="border-ink flex size-5 shrink-0 items-center justify-center rounded-full border-2 bg-white"
      >
        {active ? <span className="bg-ink size-2.5 rounded-full" /> : null}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-sm font-bold">
          {icon}
          {label}
        </span>
        <span
          className={cn('text-xs break-words', warn ? 'text-destructive font-semibold' : 'text-muted-foreground')}
          data-testid={`${testId}-detail`}
        >
          {detail}
        </span>
      </span>
    </button>
  );
}

/** A green check inside a field whose value passes the rules; the word is for screen readers. */
function ValidMark({ show, label }: { show: boolean; label: string }) {
  return show ? (
    <span
      className="text-success pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
      data-testid="field-valid"
    >
      <CircleCheck className="size-4" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  ) : null;
}
