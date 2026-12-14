'use client';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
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
import { useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useFormat } from '@/hooks/use-format';
import { track } from '@/lib/analytics';
import type { CostSummary, PassengerSummary, PriorityEligibility } from './model';
import { priceQuote } from './quote';
import { brand } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { PriceBreakdown } from '@/features/pricing/price-breakdown';
import { ReleaseNotice } from '@/features/schedules/release-badge';
import { schedulesHref, type Direction } from '@/features/schedules/query';
import { ConfirmDialog } from './confirm-dialog';
import {
  fromZincDateString,
  minPassportExpiry,
  validatePassenger,
  type PassengerDraft,
  type PassengerField,
  type PassengerInput,
} from './schema';
import { canAfford } from './submit';

export interface CheckoutProps {
  query: { date: string; time: string; direction: Direction; userId: string };
  passengers: PassengerSummary[];
  cost: CostSummary;
  eligibility: PriorityEligibility;
  awaitingRelease: boolean;
  wallet: number;
  /** zinc Payment/features walletTopUp: with top-up off there is no "Deposit now" */
  canDeposit?: boolean;
  /** false when zinc has the wallet purchase off for this customer: nothing to confirm, say so instead */
  walletPurchase?: boolean;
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
  walletPurchase = true,
}: CheckoutProps) {
  const t = useTranslations('bookings.purchase');
  const tf = useTranslations('flow');
  const tfields = useTranslations('fields');
  const tp = useTranslations('bookingActions.priority');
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
  const [confirming, setConfirming] = useState<{ passenger: PassengerInput; cost: number; quote: string } | null>(null);
  const fieldRefs = useRef<Partial<Record<PassengerField, HTMLElement | null>>>({});
  const walletRef = useRef<HTMLDivElement>(null);

  // Revalidates on every render, so a language switch re-renders the errors
  // in the new language (argon AC5) and live price refreshes never reset input.
  const validation = validatePassenger(draft, travelDate, messages);
  const errors = validation.ok ? {} : validation.errors;
  const shownError = (k: PassengerField) => (touched[k] ? errors[k] : undefined);

  // a null fee (percent rule, unknowable pre-booking) hides the opt-in
  const priorityOffered = eligibility.eligible && eligibility.fee != null;
  const priorityFee = priorityOptIn && priorityOffered ? (eligibility.fee ?? 0) : 0;
  const total = cost.final + priorityFee;
  const affordable = canAfford(wallet, cost.final, priorityFee);
  const quote = priceQuote(cost);
  const canSave = passengers.every(p => p.passportNumber !== draft.passportNumber);
  const saving = save && canSave;
  const discount = cost.subtotal - cost.final;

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
    if (!walletPurchase) return;
    if (!validation.ok) {
      setTouched({ fullName: true, gender: true, passportNumber: true, passportExpiry: true });
      const first = FIELDS.find(k => errors[k]);
      if (first) fieldRefs.current[first]?.focus();
      return;
    }
    if (!affordable || quote.length === 0) {
      walletRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Freeze exactly what the customer is approving; a live refresh behind
    // the dialog must not silently replace it.
    setConfirming({ passenger: validation.value, cost: cost.final, quote });
  }

  const reviewButton = (
    <Button
      size="lg"
      variant="catch"
      className="w-full md:w-full"
      onClick={review}
      data-testid="review"
      disabled={!walletPurchase}
    >
      {tf('review')}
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
              <Input
                id={`${ids}-name`}
                ref={el => {
                  fieldRefs.current.fullName = el;
                }}
                autoComplete="name"
                placeholder={t('fullNamePlaceholder')}
                value={draft.fullName}
                aria-invalid={shownError('fullName') ? true : undefined}
                aria-describedby={shownError('fullName') ? `${ids}-name-err` : undefined}
                onChange={e => update('fullName', e.target.value)}
                className="h-12 text-base"
              />
            </Field>

            <Field id={`${ids}-pp`} label={tfields('passportNumber')} error={shownError('passportNumber')}>
              <Input
                id={`${ids}-pp`}
                ref={el => {
                  fieldRefs.current.passportNumber = el;
                }}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                placeholder={t('passportNumberPlaceholder')}
                value={draft.passportNumber}
                aria-invalid={shownError('passportNumber') ? true : undefined}
                aria-describedby={shownError('passportNumber') ? `${ids}-pp-err` : undefined}
                onChange={e => update('passportNumber', e.target.value.trim())}
                className="h-12 text-base uppercase"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Field
                id={`${ids}-exp`}
                label={t('passportExpiry')}
                hint={tf('passportExpiryHelp')}
                error={shownError('passportExpiry')}
              >
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id={`${ids}-exp`}
                      ref={el => {
                        fieldRefs.current.passportExpiry = el;
                      }}
                      type="button"
                      variant="outline"
                      aria-invalid={shownError('passportExpiry') ? true : undefined}
                      aria-describedby={shownError('passportExpiry') ? `${ids}-exp-err` : `${ids}-exp-hint`}
                      className={cn(
                        'bg-card text-foreground h-12 w-full justify-start text-base font-normal shadow-xs',
                        !draft.passportExpiry && 'text-muted-foreground',
                      )}
                    >
                      <CalendarDays aria-hidden="true" />
                      {draft.passportExpiry
                        ? f.calendarDate(draft.passportExpiry, { dateStyle: 'long' })
                        : tf('passportExpiryPick')}
                      <ChevronDown className="ml-auto opacity-60" aria-hidden="true" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-auto p-0">
                    <Calendar
                      mode="single"
                      captionLayout="dropdown"
                      selected={draft.passportExpiry ?? undefined}
                      defaultMonth={draft.passportExpiry ?? minPassportExpiry(travelDate)}
                      startMonth={minPassportExpiry(travelDate)}
                      endMonth={new Date(travelDate.getFullYear() + 30, 11)}
                      disabled={{ before: minPassportExpiry(travelDate) }}
                      onSelect={d => update('passportExpiry', d ?? null)}
                    />
                  </PopoverContent>
                </Popover>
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
              <div className="flex min-h-11 items-center gap-3">
                <Checkbox id={`${ids}-save`} checked={save} onCheckedChange={v => setSave(v === true)} />
                <Label htmlFor={`${ids}-save`} className="text-sm font-normal">
                  {t('savePassenger')}
                </Label>
              </div>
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
            <PriceBreakdown price={cost} finalLabel={t('bookingCost')} />
            {priorityOptIn && priorityOffered ? (
              <dl className="tabular mt-3 flex flex-col gap-2 border-t pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('priorityLine')}</dt>
                  <dd>{eligibility.free === true ? t('priorityFree') : `+${f.money(eligibility.fee ?? 0)}`}</dd>
                </div>
                <div className="font-display flex justify-between text-xl font-extrabold">
                  <dt>{t('totalWithPriority')}</dt>
                  <dd>{f.money(total)}</dd>
                </div>
              </dl>
            ) : null}
            {discount > 0 ? (
              <p className="bg-success-soft text-success-soft-foreground mt-4 rounded-lg px-3 py-2 text-sm font-medium">
                {tf('youSave', { amount: f.money(discount) })}
              </p>
            ) : null}
          </section>

          {walletPurchase ? null : (
            <p
              className="bg-danger-soft text-danger-soft-foreground rounded-[1.25rem] p-5 text-sm font-medium"
              role="alert"
              data-testid="wallet-purchase-off"
            >
              {t('walletPurchaseOff')}
            </p>
          )}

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
              <p className="text-muted-foreground text-sm">{tf('balanceAfter', { amount: f.money(wallet - total) })}</p>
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

          <div className="hidden md:block">{reviewButton}</div>
        </aside>
      </div>

      {/* mobile sticky total bar */}
      <div className="pb-safe bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t-2 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">{tf('total')}</span>
            <span className="font-display tabular text-2xl font-extrabold" data-testid="sticky-total">
              {f.money(total)}
            </span>
          </div>
          <div className="flex-1">{reviewButton}</div>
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
        onPriceChanged={() => {
          setConfirming(null);
          router.refresh();
        }}
        onDone={(bookingId, priority) => {
          if (priority === 'failed') toast.error(tp('failedAfterPurchase'));
          try {
            sessionStorage.setItem(
              `purchase:${bookingId}`,
              JSON.stringify({ name: confirming?.passenger.fullName, passport: confirming?.passenger.passportNumber }),
            );
          } catch {
            // storage can be unavailable (private mode); the success page copes
          }
          const q = new URLSearchParams({ ...query, booking: bookingId });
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
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="text-destructive text-sm">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
