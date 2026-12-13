'use client';
import { Loader2, SearchCheck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge, type Tone } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { BookingKtmbCheckRes, BookingPrincipalRes } from '@/lib/api/core/data-contracts';
import { isProblemDetails } from '@/lib/api/problem';
import {
  KTMB_CHECK_POLL_INTERVAL_MS,
  deriveKtmbCheckView,
  isKtmbCheckProminent,
  relativeAge,
  shouldPoll,
} from '@/lib/ktmb_check';
import { cn } from '@/lib/utils';

type Fetched = { kind: 'ok'; check: BookingKtmbCheckRes } | { kind: 'never' } | { kind: 'failed' };

/** The generated client throws the Response on non-2xx; its parsed body is `.error`. */
function statusOf(e: unknown): number | undefined {
  return typeof e === 'object' && e !== null && 'status' in e ? Number((e as { status: unknown }).status) : undefined;
}
function detailOf(e: unknown): string | undefined {
  const err = typeof e === 'object' && e !== null && 'error' in e ? (e as { error: unknown }).error : undefined;
  return isProblemDetails(err) ? (err.detail ?? undefined) : undefined;
}

/**
 * Admin-only, READ-ONLY: asks zinc/tin whether OUR KTMB account holds a
 * ticket for this passenger/date/direction. It goes through the existing
 * Booking/{id}/ktmb-check endpoints only (never KTMB directly) and never
 * completes, refunds or recycles anything. Polls every 2s while a check is
 * Pending, up to 90s (argon KtmbAccountCheck + lib/ktmb_check.ts).
 */
export function KtmbCheck({ booking }: { booking: BookingPrincipalRes }) {
  const t = useTranslations('bookingActions.ktmbCheck');
  const f = useFormat();
  const [check, setCheck] = useState<BookingKtmbCheckRes | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  // bumped on every new request so a slow stale response cannot overwrite a newer check
  const generation = useRef(0);
  const prominent = isKtmbCheckProminent(booking.status);

  const stopPolling = useCallback(() => {
    if (timer.current != null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const fetchLatest = useCallback(async (): Promise<Fetched> => {
    try {
      const r = await browserApi().vBookingKtmbCheckDetail(booking.id, '1');
      return { kind: 'ok', check: r.data };
    } catch (e) {
      if (statusOf(e) === 404) return { kind: 'never' }; // never checked
      console.error(e);
      return { kind: 'failed' };
    }
  }, [booking.id]);

  const schedulePoll = useCallback(
    function schedule(latest: BookingKtmbCheckRes | null) {
      stopPolling();
      const at = Date.now();
      setNow(at);
      if (!alive.current || !shouldPoll(latest, at)) return;
      timer.current = setTimeout(async () => {
        const g = generation.current;
        const r = await fetchLatest();
        if (!alive.current || g !== generation.current) return;
        // a transient poll failure keeps the previous check and retries until the timeout
        const next = r.kind === 'ok' ? r.check : r.kind === 'never' ? null : latest;
        if (r.kind !== 'failed') setCheck(next);
        schedule(next);
      }, KTMB_CHECK_POLL_INTERVAL_MS);
    },
    [fetchLatest, stopPolling],
  );

  const load = useCallback(async () => {
    const g = generation.current;
    const r = await fetchLatest();
    if (!alive.current || g !== generation.current) return;
    setLoadFailed(r.kind === 'failed');
    const next = r.kind === 'ok' ? r.check : null;
    if (r.kind !== 'failed') setCheck(next);
    setLoaded(true);
    schedulePoll(next);
  }, [fetchLatest, schedulePoll]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
      stopPolling();
    };
  }, [load, stopPolling]);

  async function requestCheck() {
    setRequesting(true);
    const g = ++generation.current;
    stopPolling();
    try {
      const r = await browserApi().vBookingKtmbCheckCreate(booking.id, '1');
      if (!alive.current || g !== generation.current) return;
      setCheck(r.data);
      setLoaded(true);
      setLoadFailed(false);
      schedulePoll(r.data);
    } catch (e) {
      console.error(e);
      toast.error(detailOf(e) ?? t('requestFailed'));
      // the click bumped the generation, so an initial load still in flight was
      // discarded: reload it rather than spin "Loading…" forever
      if (!loaded) void load();
      else schedulePoll(check);
    } finally {
      setRequesting(false);
    }
  }

  const view = deriveKtmbCheckView(check, now);
  const pending = view.kind === 'pending' && !view.timedOut;
  const busy = requesting || pending;
  const ago = (iso: string) => {
    const a = relativeAge(iso, now);
    return t(`ago.${a.unit}`, { count: a.value });
  };

  let badge: { tone: Tone; label: string; spin?: boolean } | null = null;
  if (view.kind === 'pending')
    badge = view.timedOut
      ? { tone: 'neutral', label: t('badge.noAnswer') }
      : { tone: 'warning', label: t('badge.pending'), spin: true };
  else if (view.kind === 'found')
    badge = {
      tone: view.claim.kind === 'self' ? 'success' : view.claim.kind === 'other' ? 'info' : 'warning',
      label: t('badge.found'),
    };
  else if (view.kind === 'notFound') badge = { tone: 'neutral', label: t('badge.notFound') };
  else if (view.kind === 'departed') badge = { tone: 'neutral', label: t('badge.departed') };
  else if (view.kind === 'error') badge = { tone: 'danger', label: t('badge.error') };

  return (
    <section
      className={cn(
        'bg-card flex flex-col gap-4 rounded-2xl border p-5 shadow-xs',
        prominent && 'border-warning border-2',
      )}
      aria-labelledby="ktmb-check-title"
      data-testid="ktmb-check"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="ktmb-check-title" className="flex items-center gap-2 text-base font-semibold">
            <SearchCheck className="size-5" aria-hidden="true" />
            {t('title')}
          </h2>
          <p className="text-muted-foreground text-sm">{t('description')}</p>
        </div>
        <Button
          variant={prominent ? 'default' : 'outline'}
          className="h-11"
          onClick={requestCheck}
          disabled={busy}
          data-testid="ktmb-check-button"
        >
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {t('button')}
        </Button>
      </div>

      <div className="flex flex-col gap-2.5" aria-live="polite">
        {!loaded ? (
          <span className="text-muted-foreground inline-flex items-center gap-2 text-sm" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {t('loading')}
          </span>
        ) : loadFailed ? (
          <p className="text-destructive text-sm">{t('loadFailed')}</p>
        ) : view.kind === 'none' ? (
          <p className="text-muted-foreground text-sm">{t('notChecked')}</p>
        ) : (
          <>
            {badge ? (
              <StatusBadge tone={badge.tone} className="w-fit">
                {badge.spin ? <Loader2 className="size-3 animate-spin" aria-hidden="true" /> : null}
                {badge.label}
              </StatusBadge>
            ) : null}
            {view.kind === 'pending' ? (
              <p className="text-muted-foreground text-sm">
                {view.timedOut ? t('timedOut', { ago: ago(view.requestedAt) }) : t('waiting')}
              </p>
            ) : null}
            {view.kind === 'found' ? (
              <>
                <p className="font-medium">{t('found')}</p>
                <div className="flex flex-col text-sm">
                  <span>{t('ktmbBookingNo', { value: view.ktmbBookingNo ?? '—' })}</span>
                  <span>{t('ktmbTicketNo', { value: view.ktmbTicketNo ?? '—' })}</span>
                </div>
                <p className="text-sm">
                  {view.claim.kind === 'unclaimed' ? t('claim.unclaimed') : null}
                  {view.claim.kind === 'unknown' ? (
                    <span className="text-destructive break-words">
                      {t('claim.unknown', { error: view.claim.error })}
                    </span>
                  ) : null}
                  {view.claim.kind === 'self' ? t('claim.self') : null}
                  {view.claim.kind === 'other' ? (
                    <>
                      {t('claim.other')}{' '}
                      <Link
                        href={`/bookings/${view.claim.bookingId}`}
                        className="text-primary font-mono break-all underline underline-offset-2"
                      >
                        {view.claim.bookingId}
                      </Link>
                    </>
                  ) : null}
                </p>
              </>
            ) : null}
            {view.kind === 'notFound' ? <p className="font-medium">{t('notFound')}</p> : null}
            {view.kind === 'departed' ? <p className="font-medium">{t('departed')}</p> : null}
            {view.kind === 'error' ? (
              <>
                <p className="font-medium">{t('failed')}</p>
                {view.error ? <p className="text-destructive text-sm break-words">{view.error}</p> : null}
              </>
            ) : null}
            {check?.checkedAt ? (
              <p className="text-muted-foreground text-xs">
                {t('checkedAt', { datetime: f.dateTime(check.checkedAt), ago: ago(check.checkedAt) })}
                {check.requestedBy ? <> · {t('requestedBy', { user: check.requestedBy })}</> : null}
              </p>
            ) : check != null && view.kind === 'pending' ? (
              <p className="text-muted-foreground text-xs">
                {t('requestedAt', { ago: ago(check.requestedAt) })}
                {check.requestedBy ? <> · {t('requestedBy', { user: check.requestedBy })}</> : null}
              </p>
            ) : null}
          </>
        )}
        {booking.recoveryRetries != null || booking.firstRecoveringAt ? (
          <div className="text-muted-foreground flex flex-col border-t pt-3 text-sm">
            {booking.recoveryRetries != null ? (
              <span>{t('recoveryRetries', { count: booking.recoveryRetries })}</span>
            ) : null}
            {booking.firstRecoveringAt ? (
              <span>{t('firstRecoveringAt', { datetime: f.dateTime(booking.firstRecoveringAt) })}</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
