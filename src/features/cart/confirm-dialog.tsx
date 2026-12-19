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
import { SlotsSummary, TimesList } from '@/features/multislot/other-times';
import { isMultiTime } from '@/features/multislot/times';
import { cartApi, type CartPort } from './api';
import {
  claimUnresolved,
  clearUnresolved,
  decodeConfirmed,
  readUnresolved,
  readUnresolvedRaw,
  type ConfirmedCart,
} from './attempt';
import type { CartLine, CartMethod } from './model';
import { lineDate } from './line-view';
import { submitCart } from './submit';
import { removePaid } from './store';

/** What the customer approved, frozen when the dialog opened: a live re-quote behind it must not replace it. */
export interface CartConfirming extends ConfirmedCart {
  totalAmount: number;
  method: CartMethod;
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
  retryValid = valid,
  onChanged,
  onResolved,
  afterBooked,
  port,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirming: CartConfirming | null;
  userId: string;
  /** false when what was approved no longer holds (the card is gone, a method switched off): Book is disabled */
  valid: boolean;
  /** can an unresolved earlier attempt be re-sent (default: `valid`)? It is exact, so only the card matters */
  retryValid?: boolean;
  /** zinc refused because the cart or its price moved: the page re-quotes (and says so for a price change) */
  onChanged: (why: 'price-changed' | 'line-problems') => void;
  /** the unresolved attempt was cleared by the customer: the page may offer paying again */
  onResolved: () => void;
  /** runs once, after zinc confirmed the booking (e.g. saving the passenger); a failure never undoes the booking */
  afterBooked?: (lines: CartLine[]) => Promise<void> | void;
  port?: CartPort;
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
  // the after-booking hook runs once, and only for the attempt THIS dialog started from what the customer approved
  // (it holds that review's consent, e.g. to save the passenger). A recovered attempt, from a reload or an older
  // review, carries no consent: whatever is ticked now belongs to a different trip.
  const afterRan = useRef(false);
  const own = useRef<{ key: string; after: typeof afterBooked } | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [keyConflict, setKeyConflict] = useState(false);
  const attemptRef = useRef<PendingAttempt | null>(null);
  const [, setEpoch] = useState(0);
  const [done, setDone] = useState(false);

  // ONE slot per user (shared by every tab): an attempt whose outcome nobody saw (this page, another tab, or before a reload)
  const pending =
    confirming != null && typeof window !== 'undefined' ? (readUnresolved(userId)?.attempt ?? null) : null;
  // a stored body that cannot be read back cannot be re-sent exactly: the customer has to look and start over
  // a slot holding text nobody can read still occupies it: no attempt can be recovered from it and none may start, so
  // the customer is told and can clear it ("I checked, start over") by the raw key
  const damaged =
    confirming != null && typeof window !== 'undefined' && pending == null && readUnresolvedRaw(userId) !== '';
  const conflict = keyConflict || damaged || (pending != null && decodeConfirmed(pending.quote) == null);
  const blocked = unconfirmed || damaged || (pending != null && !submitting && !done);

  // the outcome is known (booked, or definitely refused): nothing of the attempt may linger in this dialog
  function settled(key?: string) {
    if (!clearUnresolved(userId, undefined, key)) toast.warning(t('clearFailed'));
    attemptRef.current = null;
    inFlight.current = false;
    setUnconfirmed(false);
    setKeyConflict(false);
  }

  async function run(mode: 'fresh' | 'again') {
    if (confirming == null || inFlight.current) return;
    if (mode === 'fresh' && (blocked || !valid)) return;
    // a retry is for the attempt this dialog SHOWS (and its exact body). If the slot holds another one now (another tab
    // resolved or replaced it), nothing is sent: the dialog refreshes to what is stored and waits for a new click.
    const earlier = mode === 'again' ? (pending ?? attemptRef.current) : null;
    if (mode === 'again' && earlier == null) return;
    if (earlier != null && readUnresolved(userId)?.attempt.key !== earlier.key) {
      toast.warning(t('attemptChanged'));
      attemptRef.current = null;
      setUnconfirmed(false);
      setKeyConflict(false);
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
    // written BEFORE the request leaves, so a reload mid-request is still an unresolved attempt. A fresh attempt only
    // CLAIMS an empty slot: if another tab holds an unresolved attempt there, that one is shown and nothing is sent.
    let attempt: PendingAttempt | null = earlier;
    if (earlier == null) {
      const claim = await claimUnresolved(userId, {
        lines: confirming.lines,
        costs: confirming.costs,
        total: confirming.total,
      });
      if (claim.kind === 'occupied') {
        setSubmitting(false);
        inFlight.current = false;
        attemptRef.current = null;
        if (readUnresolved(userId) == null) {
          // occupied by something unreadable: show the way out instead of a notice that changes nothing
          console.warn('cart: the unresolved-attempt slot holds an unreadable record; offering to clear it');
          setUnconfirmed(true);
          setKeyConflict(true);
        } else {
          toast.warning(t('attemptChanged'));
        }
        setEpoch(n => n + 1);
        return;
      }
      attempt = claim.kind === 'claimed' ? claim.attempt : null;
    }
    if (attempt == null) {
      // the browser would not keep the attempt, so a lost answer could not be recovered: do not send
      setSubmitting(false);
      inFlight.current = false;
      toast.error(t('storageFailed'));
      return;
    }
    track('Buy');
    attemptRef.current = attempt;
    if (earlier == null) own.current = { key: attempt.key, after: afterBooked };
    let r: Awaited<ReturnType<typeof submitCart>>;
    try {
      r = await submitCart(
        port ?? cartApi(),
        { userId, lines: sent.lines, costs: sent.costs, total: sent.total, idempotencyKey: attempt.key },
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
        const after = own.current != null && own.current.key === attempt.key ? own.current.after : undefined;
        if (after != null && !afterRan.current) {
          afterRan.current = true;
          try {
            await after(sent.lines);
          } catch {
            /* the booking stands; the hook says what failed */
          }
        }
        const q = new URLSearchParams({ ids: r.result.bookingIds.join(',') });
        startNavProgress();
        router.push(`/cart/success?${q}`);
        return;
      }
      case 'price-changed':
      case 'line-problems':
        settled(attempt.key);
        toast.warning(r.kind === 'price-changed' ? t('priceChanged') : t('problems'));
        onChanged(r.kind);
        return;
      case 'card-required':
        settled(attempt.key);
        toast.error(t('cardRequired'));
        onOpenChange(false);
        router.refresh();
        return;
      case 'unavailable':
        settled(attempt.key);
        toast.error(t('unavailable'));
        onOpenChange(false);
        router.refresh();
        return;
      case 'failed':
        settled(attempt.key);
        toast.error(problemMessage(r.problem));
        onOpenChange(false);
        router.refresh();
        return;
    }
  }

  // the customer has looked at My bookings and it is not there: the attempt is resolved, paying is open again
  function startOver() {
    const shown = pending ?? attemptRef.current;
    if (shown != null && readUnresolved(userId)?.attempt.key !== shown.key) {
      // somebody else's attempt is stored now: not what the customer checked, so it is not cleared
      toast.warning(t('attemptChanged'));
      attemptRef.current = null;
      setUnconfirmed(false);
      setKeyConflict(false);
      setEpoch(n => n + 1);
      return;
    }
    settled(shown?.key);
    setEpoch(n => n + 1);
    onResolved();
  }

  // while an earlier attempt is unresolved, THAT is what the dialog shows (and what Retry re-sends), never the new review
  const stored = pending != null ? decodeConfirmed(pending.quote) : null;
  const lines = stored?.lines ?? confirming?.lines ?? [];
  const shownTotal = stored != null ? Number(stored.total) || 0 : (confirming?.totalAmount ?? 0);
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
                {f.calendarDate(lineDate(l), { dateStyle: 'medium' })} ·{' '}
                {isMultiTime(l) ? <TimesList trip={l} /> : f.clock(l.time, { hourCycle: 'h12' })}
              </span>
              <span className="block">
                {l.direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb} →{' '}
                {l.direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands}
              </span>
              <span className="text-muted-foreground block break-words">{l.passenger.fullName}</span>
              {isMultiTime(l) ? <SlotsSummary trip={l} className="mt-1" /> : null}
              {l.priority ? <span className="text-warning-soft-foreground block text-xs">{tl('boost')}</span> : null}
            </li>
          ))}
        </ul>

        {confirming?.method === 'card' ? (
          <p
            className="bg-success-soft text-success-soft-foreground rounded-xl p-3 text-sm font-medium"
            data-testid="cart-confirm-card-notice"
          >
            {t('cardNotice')}
          </p>
        ) : null}

        <dl className="tabular flex flex-col gap-1 text-sm">
          <div className="font-display flex items-baseline justify-between border-t pt-3 text-2xl font-extrabold">
            <dt>{ts('total')}</dt>
            <dd data-testid="cart-confirm-total">{f.money(shownTotal)}</dd>
          </div>
          <p className="text-muted-foreground text-xs">{t('cardTotal')}</p>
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
                  disabled={!retryValid}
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
                disabled={submitting}
                data-testid="cart-unconfirmed-reset"
              >
                {tu('reset')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {!valid ? (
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
            disabled={blocked || !valid}
            data-testid="cart-pay"
          >
            {t('book', { count: lines.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
