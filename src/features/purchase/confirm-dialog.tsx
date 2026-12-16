'use client';
import { AlertTriangle, Loader2 } from 'lucide-react';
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
import { attemptHash, clearPending, markPending, readPending } from './attempt';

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
  confirming: { passenger: PassengerInput; cost: number; quote: string; method: PayMethod } | null;
  query: { date: string; time: string; direction: string; userId: string };
  travelDate: Date;
  from: string;
  to: string;
  save: boolean;
  priority: boolean;
  priorityFee: number;
  onPriceChanged: () => void;
  onDone: (bookingId: string, priority: 'none' | 'ok' | 'failed') => void;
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
  const f = useFormat();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  // a ref, not state: two taps in the same frame both read the state as false before React re-renders
  const inFlight = useRef(false);
  // the purchase got no definite answer, so the booking may exist: no second attempt from this dialog
  const [unconfirmed, setUnconfirmed] = useState(false);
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
          priority,
          method: confirming.method,
        });
  // an attempt for this very booking whose outcome nobody saw (this page, or before a reload)
  const pending = hash != null && typeof window !== 'undefined' ? readPending(hash) : null;
  // (not while this very attempt is still in flight: its own marker is not an answer yet)
  const blocked = unconfirmed || (pending != null && !submitting && !done);

  async function pay() {
    if (confirming == null || hash == null || inFlight.current || blocked || !valid) return;
    inFlight.current = true;
    setSubmitting(true);
    track('Buy');
    // written BEFORE the request leaves, so a reload mid-request is still an unresolved attempt
    markPending(hash);
    let r: Awaited<ReturnType<typeof submitPurchase>>;
    try {
      r = await submitPurchase(
        port ?? purchaseApi(),
        {
          ...query,
          passenger: confirming.passenger,
          confirmedQuote: confirming.quote,
          savePassenger: save,
          priority,
          paymentMethod: confirming.method,
        },
        { purchaseError: t('error'), createPassengerError: t('createPassengerError'), priorityError: tp('error') },
      );
    } catch {
      // anything unexpected after the request may have left: the booking may exist
      setSubmitting(false);
      setUnconfirmed(true);
      return;
    }
    setSubmitting(false);
    switch (r.kind) {
      case 'purchase-unconfirmed':
        // the marker stays: nothing here may book this again until the customer has looked at My bookings
        setUnconfirmed(true);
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
        toast.error(problemMessage(r.problem));
        onOpenChange(false);
        router.refresh();
        return;
    }
  }

  // the customer has looked at My bookings and it is not there: the attempt is resolved, booking is open again
  function startOver() {
    if (hash != null) clearPending(hash);
    inFlight.current = false;
    setUnconfirmed(false);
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
          <div className="flex justify-between border-t pt-2 text-base font-semibold">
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
              <p>{t('unconfirmedBody')}</p>
              <Link
                href={`/bookings?${new URLSearchParams({ userId: query.userId })}`}
                className="mt-2 inline-block font-semibold underline underline-offset-4"
              >
                {t('unconfirmedLink')}
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 block"
                onClick={startOver}
                data-testid="unconfirmed-reset"
              >
                {t('unconfirmedReset')}
              </Button>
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
            disabled={submitting || blocked || !valid || done}
            data-testid="pay"
          >
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {byCard ? tf('confirmBook') : tf('confirmPay', { amount: f.money(total) })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
