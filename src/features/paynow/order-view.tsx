'use client';
import { CheckCircle2, Clock, Download, ExternalLink, SearchX, ShieldAlert, Undo2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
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
import { payNowApi, type PayNowPort } from './api';
import { cartSignature } from '@/features/cart/line-view';
import { useCart } from '@/features/cart/use-cart';
import { discardHeld, readHeld, settleHeld } from './held';
import type { PayNowOrder } from './model';
import { formatPhone } from './profile';

/** How often an order waiting for payment is read again (zinc's contract: every 3 s). */
export const POLL_MS = 3000;

type Read =
  | { phase: 'loading' }
  | { phase: 'ok'; order: PayNowOrder }
  /** the order does not exist for this customer */
  | { phase: 'missing' };

export const clockText = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * The QR page of a PayNow order: the amount, the QR, a countdown, Save QR, and the order read every 3 s until it is
 * paid, expired or cancelled. zinc is the only authority on the status (a payment can win a race with a cancel or an
 * expiry: whatever it says is shown), and the first read may already say Paid.
 */
export function PayNowOrderView({
  userId,
  orderId,
  cartOn = true,
  port: portOverride,
  pollMs = POLL_MS,
}: {
  userId: string;
  orderId: string;
  /** the cart page exists (zinc has several trips in one checkout on): "back to cart" is only offered then */
  cartOn?: boolean;
  port?: PayNowPort;
  pollMs?: number;
}) {
  const t = useTranslations('paynow.order');
  const f = useFormat();
  const port = useMemo(() => portOverride ?? payNowApi(), [portOverride]);
  const [read, setRead] = useState<Read>({ phase: 'loading' });
  // consecutive reads that failed: the screen then says the check is struggling (it keeps trying)
  const [misses, setMisses] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const failure = t('connection');
  const order = read.phase === 'ok' ? read.order : null;
  // an Unknown status (one this version does not know) is read again, never acted on
  const waiting = read.phase === 'loading' || order?.status === 'AwaitingPayment' || order?.status === 'Unknown';
  // statuses only move forward: a slow answer that still says "waiting" cannot undo what a faster one settled
  const accept = useCallback((next: PayNowOrder) => {
    setRead(prev =>
      prev.phase === 'ok' &&
      prev.order.status !== 'AwaitingPayment' &&
      prev.order.status !== 'Unknown' &&
      next.status === 'AwaitingPayment'
        ? prev
        : { phase: 'ok', order: next },
    );
  }, []);

  const pollNow = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    // per effect run (a re-run, e.g. React's dev double mount, starts clean): one read at a time, so a
    // countdown-triggered read never overlaps one already on its way
    let busy = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (busy) return;
      busy = true;
      let r: Awaited<ReturnType<typeof port.getOrder>>;
      try {
        r = await port.getOrder(userId, orderId, failure);
      } finally {
        busy = false;
      }
      if (!live) return;
      if (r.ok) {
        setMisses(0);
        accept(r.data);
        if (r.data.status !== 'AwaitingPayment' && r.data.status !== 'Unknown') return;
      } else if (r.problem.status === 404) {
        // "not found" may also be a feature switched off: the note stays until the customer drops it
        setRead({ phase: 'missing' });
        return;
      } else {
        setMisses(n => n + 1);
      }
      timer = setTimeout(() => void tick(), pollMs);
    };
    pollNow.current = () => {
      if (timer) clearTimeout(timer);
      void tick();
    };
    void tick();
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [waiting, port, userId, orderId, failure, pollMs, accept]);

  // the countdown: one tick a second while the QR waits
  useEffect(() => {
    if (order?.status !== 'AwaitingPayment') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [order?.status]);

  const left = order?.expiresAt == null ? null : order.expiresAt - now;
  // the QR ran out: ask zinc at once (a poll is what expires an order), instead of waiting for the next tick
  const overdue = order?.status === 'AwaitingPayment' && left != null && left <= 0;
  useEffect(() => {
    if (overdue) pollNow.current();
  }, [overdue]);

  // paid: the trips that were paid for leave the cart (the note stays until that worked); ended without a payment: the
  // note goes and the trips stay in the cart
  const status = order?.status;
  useEffect(() => {
    if (status === 'Paid') settleHeld(userId, orderId);
    else if (
      status === 'Expired' ||
      status === 'Cancelled' ||
      status === 'LatePaid' ||
      status === 'RequireManualIntervention'
    )
      discardHeld(userId, orderId);
  }, [status, userId, orderId]);
  // the trips this order was made for (still there until it is paid): where "try again" leads
  // the cart as it is NOW (live across tabs)
  const { lines: cartLines } = useCart(userId);
  const heldHere = useMemo(() => readHeld(userId, orderId), [userId, orderId]);
  // "your trips are still in your cart" only when they really are (a one-trip order never was)
  const tripsStillInCart = useMemo(() => {
    if (heldHere.length === 0) return false;
    const now = cartLines.map(l => cartSignature([l]));
    return heldHere.every(h => now.includes(cartSignature([h])));
  }, [heldHere, cartLines]);

  const cancel = useCallback(async () => {
    if (cancelling) return;
    setCancelling(true);
    const r = await port.cancelOrder(userId, orderId, t('connection'));
    setCancelling(false);
    if (!r.ok) {
      toast.error(r.problem.message);
      return;
    }
    // Cancelled, or Paid when the payment won the race: either way this is what zinc says now
    setCancelOpen(false);
    accept(r.data);
  }, [cancelling, port, userId, orderId, t, accept]);

  const bookings = `/bookings?${new URLSearchParams({ userId })}`;
  const shell = 'page-enter mx-auto flex w-full max-w-lg flex-col gap-6 px-4 pt-6 pb-16 md:pt-10';

  if (read.phase === 'loading') {
    return (
      <div className={shell} aria-busy="true" data-testid="paynow-loading-order">
        <h1 className="text-3xl leading-none font-extrabold">{t('title')}</h1>
        <p className="text-muted-foreground" role="status">
          {t('waiting')}
        </p>
        {misses >= 2 ? (
          <p
            role="alert"
            className="bg-warning-soft text-warning-soft-foreground rounded-xl p-3 text-sm"
            data-testid="paynow-trouble"
          >
            {t('connection')}
          </p>
        ) : null}
      </div>
    );
  }

  if (read.phase === 'missing' || order == null) {
    return (
      <>
        <Outcome
          icon={<SearchX className="text-muted-foreground size-12" aria-hidden="true" />}
          title={t('notFound.title')}
          body={t('notFound.body')}
          href={bookings}
          cta={t('notFound.cta')}
          testId="paynow-missing"
        />
        {heldHere.length > 0 ? (
          <div className="mx-auto mt-3 flex max-w-md justify-center">
            <Button variant="ghost" size="sm" onClick={() => discardHeld(userId, orderId)} data-testid="paynow-forget">
              {t('notFound.forget')}
            </Button>
          </div>
        ) : null}
      </>
    );
  }

  if (order.status === 'Paid') {
    return (
      <Outcome
        icon={<CheckCircle2 className="text-success-soft-foreground size-12" aria-hidden="true" />}
        title={t('paid.title')}
        body={t('paid.body', { count: Math.max(order.lineCount, order.bookingIds.length) })}
        href={`/cart/success?${new URLSearchParams({ ids: order.bookingIds.join(','), method: 'paynow' })}`}
        cta={t('paid.cta')}
        testId="paynow-paid"
      />
    );
  }
  if (order.status === 'Expired' || order.status === 'Cancelled') {
    const key = order.status === 'Expired' ? 'expired' : 'cancelled';
    // the trips are in the cart only when this order was made from it (and the cart exists)
    const inCart = cartOn && tripsStillInCart;
    return (
      <Outcome
        icon={<XCircle className="text-muted-foreground size-12" aria-hidden="true" />}
        title={t(`${key}.title`)}
        body={inCart ? t(`${key}.body`) : t(`${key}.bodyAgain`)}
        href={inCart ? '/cart' : '/schedules'}
        cta={inCart ? t(`${key}.cta`) : t(`${key}.ctaAgain`)}
        testId={`paynow-${key}`}
      />
    );
  }
  if (order.status === 'LatePaid') {
    return (
      <Outcome
        icon={<Undo2 className="text-warning-soft-foreground size-12" aria-hidden="true" />}
        title={t('latePaid.title')}
        body={t('latePaid.body')}
        href={bookings}
        cta={t('latePaid.cta')}
        testId="paynow-late"
      />
    );
  }
  if (order.status === 'Unknown') {
    return (
      <Outcome
        icon={<Clock className="text-muted-foreground size-12" aria-hidden="true" />}
        title={t('unknown.title')}
        body={t('unknown.body')}
        href={bookings}
        cta={t('unknown.cta')}
        testId="paynow-unknown"
      />
    );
  }
  if (order.status !== 'AwaitingPayment') {
    return (
      <Outcome
        icon={<ShieldAlert className="text-warning-soft-foreground size-12" aria-hidden="true" />}
        title={t('review.title')}
        body={t('review.body')}
        href={bookings}
        cta={t('review.cta')}
        testId="paynow-review"
      />
    );
  }

  const amount = f.money(order.totalAmount);
  return (
    <div className={shell} data-testid="paynow-order">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl leading-none font-extrabold md:text-4xl">{t('title')}</h1>
        <p className="text-muted-foreground">{t('scan')}</p>
      </header>

      <section className="surface flex flex-col items-center gap-4 p-5" aria-label={t('title')}>
        <dl className="tabular flex w-full items-baseline justify-between gap-4">
          <dt className="text-muted-foreground text-sm">{t('amount')}</dt>
          <dd className="font-display text-3xl font-extrabold" data-testid="paynow-amount">
            {amount}
          </dd>
        </dl>

        {order.qrCode != null ? <QrImage code={order.qrCode} label={t('qrLabel', { amount })} /> : null}

        <div className="flex w-full items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden="true" />
            {t('timeLeft')}
          </span>
          <span className="tabular font-bold" data-testid="paynow-countdown" role="timer">
            {left == null ? '–' : clockText(left)}
          </span>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row">
          {order.qrCode != null ? <SaveQr code={order.qrCode} label={t('save')} failed={t('saveFailed')} /> : null}
          {order.qrPageUrl != null ? (
            <Button asChild size="lg" variant="outline" className="sm:flex-1">
              <a href={order.qrPageUrl} target="_blank" rel="noopener noreferrer" data-testid="paynow-open-page">
                <ExternalLink className="size-4" aria-hidden="true" />
                {t('openPage')}
              </a>
            </Button>
          ) : null}
        </div>
      </section>

      <p className="text-muted-foreground text-center text-sm" role="status" data-testid="paynow-waiting">
        {t('waiting')}
      </p>
      {misses >= 2 ? (
        <p
          role="alert"
          className="bg-warning-soft text-warning-soft-foreground rounded-xl p-3 text-sm"
          data-testid="paynow-trouble"
        >
          {t('connection')}
        </p>
      ) : null}
      {order.payee ? (
        <p className="text-muted-foreground text-center text-xs" data-testid="paynow-refund-to">
          {t('refundTo', { name: order.payee.legalName, phone: formatPhone(order.payee.phone) })}
        </p>
      ) : null}

      <Button variant="ghost" size="lg" onClick={() => setCancelOpen(true)} data-testid="paynow-cancel">
        {t('cancel')}
      </Button>

      <Dialog open={cancelOpen} onOpenChange={o => !cancelling && setCancelOpen(o)}>
        <DialogContent data-testid="paynow-cancel-dialog">
          <DialogHeader>
            <DialogTitle>{t('cancelTitle')}</DialogTitle>
            <DialogDescription>{t('cancelBody')}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" size="lg" onClick={() => setCancelOpen(false)} disabled={cancelling}>
              {t('cancelKeep')}
            </Button>
            <Button
              size="lg"
              variant="destructive"
              onClick={() => void cancel()}
              loading={cancelling}
              data-testid="paynow-cancel-yes"
            >
              {t('cancelYes')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Outcome({
  icon,
  title,
  body,
  href,
  cta,
  testId,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  href: string;
  cta: string;
  testId: string;
}) {
  return (
    <div
      className="page-enter mx-auto flex max-w-lg flex-col items-center gap-6 px-4 py-12 text-center md:py-20"
      data-testid={testId}
    >
      {icon}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl leading-none font-extrabold md:text-4xl">{title}</h1>
        <p className="text-muted-foreground">{body}</p>
      </div>
      <Button asChild size="lg" variant="catch">
        <Link href={href}>{cta}</Link>
      </Button>
    </div>
  );
}

/** The PNG data URL of a QR for `code` (drawn in the browser; the payload never leaves it). */
function useQrUrl(code: string): string | null {
  const [made, setMade] = useState<{ code: string; url: string } | null>(null);
  useEffect(() => {
    let live = true;
    void import('qrcode').then(async QR => {
      const url = await QR.toDataURL(code, { width: 640, margin: 2, errorCorrectionLevel: 'M' });
      if (live) setMade({ code, url });
    });
    return () => {
      live = false;
    };
  }, [code]);
  return made?.code === code ? made.url : null;
}

function QrImage({ code, label }: { code: string; label: string }) {
  const url = useQrUrl(code);
  return (
    <div className="flex aspect-square w-full max-w-72 items-center justify-center rounded-2xl bg-white p-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a generated data URL: nothing to optimise
        <img src={url} alt={label} width={288} height={288} className="size-full" data-testid="paynow-qr" />
      ) : (
        <span className="text-muted-foreground text-sm" aria-hidden="true">
          …
        </span>
      )}
    </div>
  );
}

function SaveQr({ code, label, failed }: { code: string; label: string; failed: string }) {
  const url = useQrUrl(code);
  return (
    <Button
      size="lg"
      variant="outline"
      className="sm:flex-1"
      disabled={url == null}
      data-testid="paynow-save-qr"
      onClick={() => {
        if (url == null) return;
        try {
          const a = document.createElement('a');
          a.href = url;
          a.download = 'paynow-qr.png';
          document.body.appendChild(a);
          a.click();
          a.remove();
        } catch {
          toast.error(failed);
        }
      }}
    >
      <Download className="size-4" aria-hidden="true" />
      {label}
    </Button>
  );
}
