'use client';
import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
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
import { startNavProgress } from '@/lib/loading';
import { brand } from '@/lib/brand';
import type { PendingAttempt } from '@/features/purchase/attempt';
import { cartApi, type CartPort } from './api';
import { payNowApi, type PayNowPort } from '@/features/paynow/api';
import { holdLines } from '@/features/paynow/held';
import { clearUnresolved, decodeConfirmed, markUnresolved, readUnresolved, type ConfirmedCart } from './attempt';
import { lineDate } from './line-view';
import { submitCart } from './submit';
import { removePaid } from './store';

/** What the customer approved, frozen when the dialog opened: a live re-quote behind it must not replace it. */
export interface CartConfirming extends ConfirmedCart {
  totalAmount: number;
}

/**
 * The last look before paying the whole cart with the saved card: every trip, the one total, then ONE submit-lines
 * call (every booking or none). Safety is the single-trip dialog's: the attempt is marked before the request leaves
 * and re-sent with the SAME Idempotency-Key, so a lost answer can never book twice.
 */
export function CartConfirmDialog({
  open,
  onOpenChange,
  confirming,
  userId,
  valid,
  onChanged,
  onResolved,
  onProfileRequired,
  boundKey = null,
  port,
  payNowPort,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirming: CartConfirming | null;
  userId: string;
  /** false when what was approved no longer holds (the card is gone, a method switched off): Book is disabled */
  valid: boolean;
  /** zinc refused because the cart or its price moved: the page re-quotes (and says so for a price change) */
  onChanged: (why: 'price-changed' | 'line-problems') => void;
  /** the unresolved attempt was cleared by the customer: the page may offer paying again */
  onResolved: () => void;
  /** PayNow: zinc has no refund details for this customer yet: the page asks for them */
  onProfileRequired?: () => void;
  /** a recovery dialog is bound to the attempt it was opened for: once that attempt is gone (resolved elsewhere) it pays nothing */
  boundKey?: string | null;
  port?: CartPort;
  payNowPort?: PayNowPort;
}) {
  const t = useTranslations('cart.confirm');
  const tu = useTranslations('cart.unconfirmed');
  const ts = useTranslations('cart.summary');
  const tl = useTranslations('cart.line');
  const tc = useTranslations('cart');
  const f = useFormat();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  // a ref, not state: two taps in the same frame both read the state as false before React re-renders
  const inFlight = useRef(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [keyConflict, setKeyConflict] = useState(false);
  const attemptRef = useRef<PendingAttempt | null>(null);
  const [, setEpoch] = useState(0);
  const [done, setDone] = useState(false);

  // ONE slot per user (shared by every tab): an attempt whose outcome nobody saw (this page, another tab, or before a reload)
  const pending =
    confirming != null && typeof window !== 'undefined' ? (readUnresolved(userId)?.attempt ?? null) : null;
  // a stored body that cannot be read back cannot be re-sent exactly: the customer has to look and start over
  const conflict = keyConflict || (pending != null && decodeConfirmed(pending.quote) == null);
  const blocked = unconfirmed || (pending != null && !submitting && !done);
  const orphaned = boundKey != null && pending?.key !== boundKey && !submitting && !done;
  // what the screen describes is what a retry would SEND: the stored attempt when there is one, else this confirmation
  const stored = pending == null ? null : decodeConfirmed(pending.quote);
  const view =
    stored != null
      ? { method: stored.method, lines: stored.lines, totalAmount: Number(stored.total) || 0 }
      : confirming;

  // the outcome is known (booked, or definitely refused): nothing of the attempt may linger in this dialog
  function settled(key: string | undefined = attemptRef.current?.key) {
    if (!clearUnresolved(userId, undefined, key)) toast.warning(t('clearFailed'));
    attemptRef.current = null;
    inFlight.current = false;
    setUnconfirmed(false);
    setKeyConflict(false);
  }

  async function run(mode: 'fresh' | 'again') {
    if (confirming == null || inFlight.current) return;
    if (orphaned) return;
    if (mode === 'fresh' && (blocked || !valid)) return;
    if (mode === 'fresh' && readUnresolved(userId) != null) {
      // another view (or tab) holds an unresolved payment: nothing new may start until that one is resolved
      setUnconfirmed(true);
      return;
    }
    const earlier = mode === 'again' ? (readUnresolved(userId)?.attempt ?? attemptRef.current) : null;
    if (mode === 'again' && earlier == null) return;
    // a retry acts only on the attempt the dialog SHOWS (and, for a recovery dialog, the one it was opened for): if the
    // slot holds another one by now, show that instead and ask for a new click
    if (
      mode === 'again' &&
      earlier != null &&
      (earlier.key !== pending?.key || (boundKey != null && earlier.key !== boundKey))
    ) {
      setEpoch(n => n + 1);
      return;
    }
    // a re-send carries the EXACT body of the first call (its lines, costs and total), whatever the cart looks like now
    const sent = earlier == null ? confirming : decodeConfirmed(earlier.quote);
    if (sent == null) {
      setUnconfirmed(true);
      setKeyConflict(true);
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    track('Buy');
    // written BEFORE the request leaves, so a reload mid-request is still an unresolved attempt
    const attempt =
      earlier ??
      markUnresolved(userId, {
        method: confirming.method,
        lines: confirming.lines,
        costs: confirming.costs,
        total: confirming.total,
      });
    if (attempt == null) {
      // the browser would not keep the attempt, so a lost answer could not be recovered: do not send
      setSubmitting(false);
      inFlight.current = false;
      toast.error(t('storageFailed'));
      return;
    }
    attemptRef.current = attempt;
    let r: Awaited<ReturnType<typeof submitCart>>;
    try {
      r = await submitCart(
        port ?? cartApi(),
        payNowPort ?? payNowApi(),
        {
          userId,
          method: sent.method,
          lines: sent.lines,
          costs: sent.costs,
          total: sent.total,
          idempotencyKey: attempt.key,
        },
        t('failed'),
      );
    } catch {
      setSubmitting(false);
      inFlight.current = false;
      setUnconfirmed(true);
      return;
    }
    setSubmitting(false);
    switch (r.kind) {
      case 'unconfirmed':
        // the marker stays: only a re-send with the same key may follow
        inFlight.current = false;
        setUnconfirmed(true);
        return;
      case 'key-conflict':
        // zinc has this key for a different body: nothing may be re-sent until the customer looked
        inFlight.current = false;
        setUnconfirmed(true);
        setKeyConflict(true);
        return;
      case 'ok': {
        // booked: the marker goes and so do the trips that were paid for (a trip added in another tab stays), but the
        // in-flight latch STAYS set so a tap during the navigation cannot pay a second time
        if (!clearUnresolved(userId, undefined, attempt.key)) toast.warning(t('clearFailed'));
        if (!removePaid(userId, sent.lines)) toast.warning(t('cleanupFailed'));
        setDone(true);
        const q = new URLSearchParams({ ids: r.result.bookingIds.join(',') });
        startNavProgress();
        router.push(`/cart/success?${q}`);
        return;
      }
      case 'order': {
        // the bookings wait for the QR: the order page takes over, and the trips stay in the cart until it is PAID
        // the way back to this QR is kept first; only then may the attempt (the other way back) go
        if (holdLines(userId, r.order.orderId, sent.lines)) {
          if (!clearUnresolved(userId, undefined, attempt.key)) toast.warning(t('clearFailed'));
        } else {
          toast.warning(t('holdFailed'));
        }
        setDone(true);
        startNavProgress();
        router.push(`/paynow/${encodeURIComponent(r.order.orderId)}`);
        return;
      }
      case 'profile-required':
        settled();
        toast.error(t('profileRequired'));
        onOpenChange(false);
        onProfileRequired?.();
        return;
      case 'paynow-unavailable':
        settled();
        toast.error(t('paynowUnavailable'));
        onOpenChange(false);
        return;
      case 'price-changed':
      case 'line-problems':
        settled();
        toast.warning(r.kind === 'price-changed' ? t('priceChanged') : t('problems'));
        onChanged(r.kind);
        return;
      case 'card-required':
        settled();
        toast.error(t('cardRequired'));
        onOpenChange(false);
        router.refresh();
        return;
      case 'unavailable':
        // a REPLAY answered "feature off" is no proof that the first call did nothing: the attempt stays
        if (mode === 'again') {
          inFlight.current = false;
          setUnconfirmed(true);
          return;
        }
        settled();
        toast.error(t('unavailable'));
        onOpenChange(false);
        router.refresh();
        return;
      case 'failed':
        settled();
        toast.error(problemMessage(r.problem));
        onOpenChange(false);
        router.refresh();
        return;
    }
  }

  // the customer has looked at My bookings and it is not there: the attempt is resolved, paying is open again
  function startOver() {
    // only the attempt this dialog shows is released; an orphaned dialog (resolved elsewhere) releases nothing
    if (orphaned) return;
    const shown = pending?.key ?? attemptRef.current?.key ?? boundKey ?? undefined;
    // no concrete attempt shown: nothing to release (a stale dialog must not clear one it never saw)
    if (shown != null) settled(shown);
    setEpoch(n => n + 1);
    onResolved();
  }

  const lines = view?.lines ?? [];
  return (
    <Dialog open={open} onOpenChange={o => !submitting && !done && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md" data-testid="cart-confirm">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{tc('trips', { count: lines.length })}</DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-2" data-testid="cart-confirm-lines">
          {lines.map(l => (
            <li key={l.id} className="bg-muted rounded-xl p-3 text-sm">
              <span className="block font-semibold">
                {f.calendarDate(lineDate(l), { dateStyle: 'medium' })} · {f.clock(l.time, { hourCycle: 'h12' })}
              </span>
              <span className="block">
                {l.direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb} →{' '}
                {l.direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands}
              </span>
              <span className="text-muted-foreground block break-words">{l.passenger.fullName}</span>
              {l.priority ? <span className="text-warning-soft-foreground block text-xs">{tl('boost')}</span> : null}
            </li>
          ))}
        </ul>

        {view?.method === 'card' ? (
          <p
            className="bg-success-soft text-success-soft-foreground rounded-xl p-3 text-sm font-medium"
            data-testid="cart-confirm-card-notice"
          >
            {t('cardNotice')}
          </p>
        ) : null}
        {view?.method === 'paynow' ? (
          <p
            className="bg-warning-soft text-warning-soft-foreground rounded-xl p-3 text-sm font-medium"
            data-testid="cart-confirm-paynow-notice"
          >
            {t('paynowNotice')}
          </p>
        ) : null}

        <dl className="tabular flex flex-col gap-1 text-sm">
          <div className="font-display flex items-baseline justify-between border-t pt-3 text-2xl font-extrabold">
            <dt>{ts('total')}</dt>
            <dd data-testid="cart-confirm-total">{f.money(view?.totalAmount ?? 0)}</dd>
          </div>
          <p className="text-muted-foreground text-xs">
            {view?.method === 'paynow' ? t('paynowTotal') : t('cardTotal')}
          </p>
        </dl>

        {blocked ? (
          <Alert
            className="border-warning/50 bg-warning-soft text-warning-soft-foreground"
            data-testid="cart-unconfirmed"
          >
            <AlertTriangle className="text-warning-soft-foreground" />
            <AlertTitle>{tu('title')}</AlertTitle>
            <AlertDescription className="text-warning-soft-foreground/90">
              <p>{conflict ? tu('conflictBody') : tu('body')}</p>
              <Link
                href={`/bookings?${new URLSearchParams({ userId })}`}
                className="mt-2 inline-block font-semibold underline underline-offset-4"
              >
                {tu('link')}
              </Link>
              {conflict ? null : (
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 block"
                  onClick={() => run('again')}
                  loading={submitting}
                  disabled={!valid || orphaned}
                  data-testid="cart-retry"
                >
                  {tu('retry')}
                </Button>
              )}
              {/* always offered: a record that outlived a known outcome (storage that would not let go) can be dropped */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 block"
                onClick={startOver}
                disabled={submitting || orphaned}
                data-testid="cart-unconfirmed-reset"
              >
                {tu('reset')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {!valid || orphaned ? (
          <p role="alert" className="text-destructive text-sm font-medium" data-testid="cart-confirm-stale">
            {t('stale')}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            size="lg"
            variant="catch"
            className="w-full"
            onClick={() => run('fresh')}
            loading={submitting || done}
            disabled={blocked || !valid || orphaned}
            data-testid="cart-pay"
          >
            {view?.method === 'paynow' ? t('payNow', { count: lines.length }) : t('book', { count: lines.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
