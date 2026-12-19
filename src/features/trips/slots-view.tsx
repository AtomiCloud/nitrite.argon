'use client';
import { Clock3, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import { clockKey } from '@/features/multislot/times';
import type { Booking } from './model';
import { isQueued } from './status';

/** Every time the customer listed, earliest first; empty for an ordinary booking (the fields are absent there). */
export function watchedTimes(b: Pick<Booking, 'slotOptions'>): string[] {
  return b.slotOptions != null && b.slotOptions.length > 1 ? [...b.slotOptions].sort() : [];
}

/** The times still being watched: the accepted ones (a pinned party member watches just the pinned time). */
export function watchingTimes(b: Pick<Booking, 'slotOptions' | 'acceptedTimes'>): string[] {
  const accepted = b.acceptedTimes != null && b.acceptedTimes.length > 0 ? b.acceptedTimes : watchedTimes(b);
  return [...accepted].sort();
}

export const isMultiSlot = (b: Pick<Booking, 'slotOptions'>): boolean => watchedTimes(b).length > 1;

/**
 * What a several-times booking is doing, in the customer's words: "Watching 8:30 AM · 9:00 AM · 9:30 AM" while it
 * waits, "Bought 9:00 AM" once a ticket exists (the other times greyed: "no longer watched"). Renders nothing for an
 * ordinary booking. The status pill beside it is unchanged.
 */
export function SlotsLine({ booking, className }: { booking: Booking; className?: string }) {
  const t = useTranslations('bookings.slots');
  const f = useFormat();
  const times = watchedTimes(booking);
  if (times.length === 0) return null;
  const clock = (x: string) => f.clock(x, { hourCycle: 'h12' });
  const list = watchingTimes(booking).map(clock).join(' · ');
  const bought = booking.status === 'Completed' || booking.status === 'Terminated';
  if (bought && booking.time) {
    return (
      <div className={cn('flex flex-col gap-1 text-sm', className)} data-testid="slots-bought">
        <p className="flex items-center gap-1.5 font-semibold">
          <Clock3 className="size-4 shrink-0" aria-hidden="true" />
          {t('bought', { time: clock(booking.time) })}
        </p>
        <ul className="text-muted-foreground flex flex-wrap gap-x-3 text-xs" aria-label={t('listLabel')}>
          {times.map(x => {
            const was = clockKey(x) === clockKey(booking.time ?? '');
            return (
              <li key={x} data-testid="slot-time" data-bought={was} className={cn(!was && 'line-through')}>
                {clock(x)}
                {was ? null : <span className="sr-only"> — {t('notWatched')}</span>}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }
  return (
    <p
      className={cn('flex items-center gap-1.5 text-sm font-semibold', className)}
      data-testid={isQueued(booking.status) ? 'slots-watching' : 'slots-listed'}
    >
      <Clock3 className="size-4 shrink-0" aria-hidden="true" />
      {isQueued(booking.status) ? t('watching', { times: list }) : t('listed', { times: list })}
    </p>
  );
}

/** The admin table's compact time: "8:30 AM (+2)", the full list as a tooltip (and for screen readers). */
export function AdminTimes({ booking }: { booking: Booking }) {
  const t = useTranslations('bookings.slots');
  const f = useFormat();
  const times = watchedTimes(booking);
  if (times.length === 0) return <>{booking.time ? f.clock(booking.time, { hourCycle: 'h12' }) : ''}</>;
  const all = times.map(x => f.clock(x, { hourCycle: 'h12' })).join(' · ');
  const first = booking.time ?? times[0];
  return (
    <span title={t('adminTooltip', { times: all, party: booking.partyId ?? '' })} data-testid="admin-times">
      {f.clock(first, { hourCycle: 'h12' })}{' '}
      <span className="text-muted-foreground">{t('more', { count: times.length - 1 })}</span>
      <span className="sr-only"> — {t('adminTooltip', { times: all, party: booking.partyId ?? '' })}</span>
    </span>
  );
}

/** Staff detail for a several-times booking: all the times, the attempt time, whether pay started, the party. */
export function AdminSlotsCard({ booking, className }: { booking: Booking; className?: string }) {
  const t = useTranslations('bookings.slots');
  const f = useFormat();
  const times = watchedTimes(booking);
  if (times.length === 0 && !booking.partyId) return null;
  const clock = (x: string) => f.clock(x, { hourCycle: 'h12' });
  const accepted = booking.acceptedTimes ?? times;
  const pinned = times.length > 1 && accepted.length === 1;
  return (
    <section className={cn('surface flex flex-col gap-3 p-5', className)} data-testid="admin-slots">
      <h2 className="text-lg font-extrabold">{t('adminTitle')}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t('requested')}</dt>
        <dd className="text-right font-medium" data-testid="admin-slots-requested">
          {times.map(clock).join(' · ')}
        </dd>
        <dt className="text-muted-foreground">{t('accepted')}</dt>
        <dd className="text-right font-medium" data-testid="admin-slots-accepted">
          {accepted.map(clock).join(' · ')}
          {pinned ? <span className="text-muted-foreground block text-xs font-normal">{t('pinned')}</span> : null}
        </dd>
        <dt className="text-muted-foreground">{t('attempt')}</dt>
        <dd className="text-right font-medium" data-testid="admin-slots-attempt">
          {booking.time ? clock(booking.time) : '—'}
        </dd>
        <dt className="text-muted-foreground">{t('payStarted')}</dt>
        <dd className="text-right font-medium" data-testid="admin-slots-pay">
          {booking.payStartedAt ? f.dateTime(booking.payStartedAt) : t('payNotStarted')}
        </dd>
        {booking.paymentAttemptId ? (
          <>
            <dt className="text-muted-foreground">{t('attemptId')}</dt>
            <dd className="text-right font-mono text-xs break-all" data-testid="admin-slots-attempt-id">
              {booking.paymentAttemptId}
            </dd>
          </>
        ) : null}
        {booking.partyId ? (
          <>
            <dt className="text-muted-foreground flex items-center gap-1.5">
              <Users className="size-4" aria-hidden="true" />
              {t('party')}
            </dt>
            <dd className="text-right font-medium break-all" data-testid="admin-slots-party">
              <Link
                href={`/bookings?partyId=${encodeURIComponent(booking.partyId)}`}
                className="text-primary underline underline-offset-2"
              >
                {t('partyMembers')}
              </Link>
              <span className="text-muted-foreground block text-xs font-normal">{booking.partyId}</span>
            </dd>
          </>
        ) : null}
      </dl>
      {booking.payStartedAt && booking.status === 'RequireManualIntervention' ? (
        <p
          className="bg-warning-soft text-warning-soft-foreground rounded-xl p-3 text-sm"
          data-testid="admin-slots-fence"
        >
          {t('fenceNote', { time: booking.time ? clock(booking.time) : '' })}
        </p>
      ) : null}
    </section>
  );
}
