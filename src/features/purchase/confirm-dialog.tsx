'use client';
import { AlertTriangle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFormat } from '@/hooks/use-format';
import { track } from '@/lib/analytics';
import { problemMessage } from '@/lib/api/problem';
import type { PassengerInput } from './schema';
import type { PayMethod } from './payment-options';
import { purchaseApi, type PurchasePort } from './api';
import { submitPurchase } from './submit';
import { attemptHash, clearPending, markPending, readPending, type PendingAttempt } from './attempt';

export function ConfirmDialog({
  open,
  onOpenChange,
  confirming,
  query,
  travelDate,
  from,
  to,
  save,
  priority,
  priorityFee,
  onPriceChanged,
  onDone,
  valid = true,
  port,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirming: { passenger: PassengerInput; cost: number; quote: string; method: Exclude<PayMethod, 'paynow'> } | null;
  query: { date: string; time: string; direction: string; userId: string };
  travelDate: Date;
  from: string;
  to: string;
  save: boolean;
  priority: boolean;
  priorityFee: number;
  onPriceChanged: () => void;
  onDone: (bookingId: string, priority: 'none' | 'ok' | 'failed' | 'price-changed') => void;
  /** false when what was approved no longer holds (the card is gone, the method switched off): Book is disabled */
  valid?: boolean;
  /** injectable for tests; defaults to the browser adapter */
  port?: PurchasePort;
}) {
  const t = useTranslations('bookingActions.purchase');
  const tp = useTranslations('bookingActions.priority');
  const tb = useTranslations('bookings.purchase');
  const tf = useTranslations('flow');
  const tfields = useTranslations('fields');
  const tBusy = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  // a ref, not state: two taps in the same frame both read the state as false before React re-renders
  const inFlight = useRef(false);
  // the purchase got no definite answer, so the booking may exist: only a re-send with the SAME key may follow
  const [unconfirmed, setUnconfirmed] = useState(false);
  // zinc says the key was used for a different request: this attempt cannot be replayed, the customer must look
  const [conflict, setConflict] = useState(false);
  // the attempt in flight on this page (its key and quote), for when storage is blocked
  const attemptRef = useRef<PendingAttempt | null>(null);
  // bumped when the customer clears an unresolved attempt, so the stored marker is read again
  const [, setEpoch] = useState(0);
  // booked: the dialog stays up while the page navigates, and must not book again meanwhile
  const [done, setDone] = useState(false);

  // what is being bought, as a digest: the key to the unresolved-attempt marker that outlives a reload
  const hash =
    confirming == null
      ? null
      : attemptHash({
          userId: query.userId,
          date: query.date,
          time: query.time,
          direction: query.direction,
          passportNumber: confirming.passenger.passportNumber,
          method: confirming.method,
        });
  // an attempt for this very booking whose outcome nobody saw (this page, or before a reload)
  const pending = hash != null && typeof window !== 'undefined' ? readPending(hash) : null;
  // (not while this very attempt is still in flight: its own marker is not an answer yet)
  const blocked = unconfirmed || (pending != null && !submitting && !done);

  // 'fresh': a new attempt with a new key. 'again': re-send the unresolved attempt with ITS key and quote, so zinc
  // returns the booking the first call made (or makes it once): never a second booking.
  async function run(mode: 'fresh' | 'again') {
    if (confirming == null || hash == null || inFlight.current || !valid) return;
    if (mode === 'fresh' && blocked) return;
    const earlier = mode === 'again' ? (readPending(hash) ?? attemptRef.current) : null;
    if (mode === 'again' && earlier == null) return;
    inFlight.current = true;
    setSubmitting(true);
    track('Buy');
    // written BEFORE the request leaves, so a reload mid-request is still an unresolved attempt
    const attempt = earlier ?? markPending(hash, undefined, undefined, confirming.quote);
    attemptRef.current = attempt;
    let r: Awaited<ReturnType<typeof submitPurchase>>;
    try {
      r = await submitPurchase(
        port ?? purchaseApi(),
        {
          ...query,
          passenger: confirming.passenger,
          confirmedQuote: attempt.quote ?? confirming.quote,
          savePassenger: save,
          priority,
          priorityFee: priority ? priorityFee : undefined,
          paymentMethod: confirming.method,
          idempotencyKey: attempt.key,
          replay: earlier != null,
        },
        { purchaseError: t('error'), createPassengerError: t('createPassengerError'), priorityError: tp('error') },
      );
    } catch {
      // anything unexpected after the request may have left: the booking may exist
      setSubmitting(false);
      inFlight.current = false;
      setUnconfirmed(true);
      return;
    }
    setSubmitting(false);
    switch (r.kind) {
      case 'purchase-unconfirmed':
        // the marker stays: only a re-send with the same key ("try again") may follow, never a fresh booking
        inFlight.current = false;
        setUnconfirmed(true);
        return;
      case 'key-conflict':
        // zinc has this key for a different request: nothing may be re-sent until the customer looked
        inFlight.current = false;
        setUnconfirmed(true);
        setConflict(true);
        return;
      case 'ok':
        // booked: the marker goes, but the in-flight latch STAYS set, so a tap during the navigation to the
        // success page cannot book a second time
        clearPending(hash);
        setDone(true);
        toast.success(t('success'));
        if (r.priority === 'ok') toast.success(tp('success'));
        onDone(r.bookingId, r.priority);
        return;
      case 'price-changed':
        clearPending(hash);
        inFlight.current = false;
        toast.warning(t('priceChanged'));
        onPriceChanged();
        return;
      case 'quote-failed':
      case 'passenger-failed':
      case 'purchase-failed':
        clearPending(hash);
        inFlight.current = false;
        // zinc refusing a second booking of the same passenger on the same train is a definite answer with its own
        // words; nothing is locked
        toast.error(r.problem.reason === 'already_booked' ? t('alreadyBooked') : problemMessage(r.problem));
        onOpenChange(false);
        router.refresh();
        return;
    }
  }

  const pay = () => run('fresh');
  const tryAgain = () => run('again');

  // the customer has looked at My bookings and it is not there: the attempt is resolved, booking is open again
  function startOver() {
    if (hash != null) clearPending(hash);
    attemptRef.current = null;
    inFlight.current = false;
    setUnconfirmed(false);
    setConflict(false);
    setEpoch(n => n + 1);
  }

  const p = confirming?.passenger;
  const byCard = confirming?.method === 'card';
  const total = (confirming?.cost ?? 0) + (priority ? priorityFee : 0);

  return (
    <Dialog open={open} onOpenChange={o => !submitting && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tf('confirmTitle')}</DialogTitle>
          <DialogDescription>
            <span className="block">
              {f.calendarDate(travelDate, { dateStyle: 'medium' })} · {f.clock(query.time, { hourCycle: 'h12' })}
            </span>
            <span className="text-foreground block font-medium">
              <span className="whitespace-nowrap">{from}</span> → <span className="whitespace-nowrap">{to}</span>
            </span>
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-warning/50 bg-warning-soft text-warning-soft-foreground">
          <AlertTriangle className="text-warning-soft-foreground" />
          <AlertTitle>{t('importantTitle')}</AlertTitle>
          <AlertDescription className="text-warning-soft-foreground/90">{t('importantBody')}</AlertDescription>
        </Alert>

        {p ? (
          <dl className="bg-muted grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl p-4 text-sm">
            <dt className="text-muted-foreground">{tfields('fullName')}</dt>
            <dd className="text-right font-medium break-words">{p.fullName}</dd>
            <dt className="text-muted-foreground">{tfields('passportNumber')}</dt>
            <dd className="text-right font-medium uppercase">{p.passportNumber}</dd>
            <dt className="text-muted-foreground">{t('passportExpiry')}</dt>
            <dd className="text-right font-medium">{f.calendarDate(p.passportExpiry, { dateStyle: 'medium' })}</dd>
            <dt className="text-muted-foreground">{tfields('gender')}</dt>
            <dd className="text-right font-medium">{p.gender === 'M' ? t('male') : t('female')}</dd>
          </dl>
        ) : null}

        {byCard ? (
          <p
            className="bg-success-soft text-success-soft-foreground rounded-xl p-3 text-sm font-medium"
            data-testid="confirm-card-notice"
          >
            {t('cardNotice')}
          </p>
        ) : null}

        <dl className="tabular flex flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{tb('bookingCost')}</dt>
            <dd>{f.money(confirming?.cost ?? 0)}</dd>
          </div>
          {priority ? (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tb('priorityLine')}</dt>
              <dd>{priorityFee === 0 ? tb('priorityFree') : `+${f.money(priorityFee)}`}</dd>
            </div>
          ) : null}
          <div className="font-display flex items-baseline justify-between border-t pt-3 text-2xl font-extrabold">
            <dt>{byCard ? t('cardTotalLabel') : tf('total')}</dt>
            <dd data-testid="confirm-total">{f.money(total)}</dd>
          </div>
        </dl>

        {blocked ? (
          <Alert
            className="border-warning/50 bg-warning-soft text-warning-soft-foreground"
            data-testid="purchase-unconfirmed"
          >
            <AlertTriangle className="text-warning-soft-foreground" />
            <AlertTitle>{t('unconfirmedTitle')}</AlertTitle>
            <AlertDescription className="text-warning-soft-foreground/90">
              <p>{conflict ? t('unconfirmedConflictBody') : t('unconfirmedBody')}</p>
              <Link
                href={`/bookings?${new URLSearchParams({ userId: query.userId })}`}
                className="mt-2 inline-block font-semibold underline underline-offset-4"
              >
                {t('unconfirmedLink')}
              </Link>
              {conflict ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3 block"
                  onClick={startOver}
                  disabled={submitting}
                  data-testid="unconfirmed-reset"
                >
                  {t('unconfirmedReset')}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 block"
                  onClick={tryAgain}
                  loading={submitting}
                  loadingLabel={tBusy('retrying')}
                  disabled={!valid}
                  data-testid="purchase-retry"
                >
                  {t('unconfirmedRetry')}
                </Button>
              )}
            </AlertDescription>
          </Alert>
        ) : null}

        {!valid ? (
          <p role="alert" className="text-destructive text-sm font-medium" data-testid="confirm-stale">
            {t('confirmStale')}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            size="lg"
            className="w-full"
            onClick={pay}
            loading={submitting || done}
            loadingLabel={tBusy(byCard ? 'booking' : 'paying')}
            disabled={blocked || !valid}
            data-testid="pay"
          >
            {byCard ? tf('confirmBook') : tf('confirmPay', { amount: f.money(total) })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
