'use client';
import { ChevronRight, Ticket, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import type { Booking } from './model';
import { fromZincDateString } from '@/features/purchase/schema';
import { ReleaseBadge } from '@/features/schedules/release-badge';
import { ManualInterventionActions, RevertButton } from './admin-actions';
import { CancelDialog } from './cancel-dialog';
import { QueuePosition } from './queue-position';
import { canTerminate, isQueued } from './status';
import { TerminateDialog } from './terminate-dialog';
import { PaymentChip, PriorityBadge, RouteTitle, StatusPill } from './trip-bits';
import type { Actor } from './types';

/**
 * One trip in the list (Mobbin refs: Klook "My bookings", GetYourGuide
 * upcoming bookings). The departure leads, then route, passenger and status;
 * the actions that apply to this status sit in the footer.
 */
export function BookingCard({
  booking: b,
  actor,
  awaitingRelease,
  now,
  index = 0,
}: {
  booking: Booking;
  actor: Actor;
  awaitingRelease: boolean;
  /** server clock for the terminate cutoff, so SSR and hydration agree */
  now: number;
  /** position in the list, staggers the entry animation */
  index?: number;
}) {
  const t = useTranslations('bookingActions');
  const f = useFormat();
  const date = fromZincDateString(b.date);
  const passenger = `${b.passenger.fullName ?? ''} (${b.passenger.passportNumber ?? ''})`;
  // queue position on the user's own rows only: the admin list shows other users' bookings
  const showQueue = !actor.isAdmin && isQueued(b.status);
  const terminable = b.status === 'Completed' && canTerminate(b.date, b.time, new Date(now));
  const detailHref = `/bookings/${b.id}`;

  const gone = b.status === 'Cancelled' || b.status === 'Refunded' || b.status === 'Terminated';

  return (
    <li
      className="surface pop-in flex flex-col"
      style={{ '--i': index } as React.CSSProperties}
      data-testid="booking-card"
      data-status={b.status}
      data-booking-id={b.id}
    >
      <div className="flex gap-3 p-3.5 sm:gap-4 sm:p-4">
        {/* calendar stub (Klook trips ref) */}
        <Link
          href={detailHref}
          tabIndex={-1}
          aria-hidden="true"
          className={cn(
            'flex w-[3.75rem] shrink-0 flex-col items-center justify-center self-start rounded-xl py-2 text-center sm:w-16',
            gone ? 'bg-secondary text-muted-foreground' : 'bg-primary text-primary-foreground',
          )}
        >
          {date ? (
            <>
              <span className="text-[11px] font-bold uppercase opacity-80">
                {f.calendarDate(date, { weekday: 'short' })}
              </span>
              <span className="font-display tabular text-2xl leading-none font-extrabold">
                {f.calendarDate(date, { day: 'numeric' })}
              </span>
              <span className="text-[11px] font-bold uppercase opacity-80">
                {f.calendarDate(date, { month: 'short' })}
              </span>
            </>
          ) : (
            <span className="text-xs font-bold">{b.date}</span>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill status={b.status} />
            <PaymentChip booking={b} card={actor.card ?? null} />
            {b.priority ? <PriorityBadge /> : null}
            {awaitingRelease ? <ReleaseBadge /> : null}
          </div>
          <Link
            href={detailHref}
            className="focus-visible:ring-ring min-w-0 rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <p
              className={cn(
                'font-display tabular text-2xl leading-none font-extrabold tracking-tight',
                gone && 'text-muted-foreground decoration-catch/70 line-through decoration-2',
              )}
            >
              <span className="sr-only">
                {date ? f.calendarDate(date, { weekday: 'short', day: 'numeric', month: 'short' }) : b.date} ·{' '}
              </span>
              <span className="whitespace-nowrap">{b.time ? f.clock(b.time, { hourCycle: 'h12' }) : ''}</span>
            </p>
            <p className="mt-1 text-sm font-semibold">
              <RouteTitle direction={b.direction} />
            </p>
          </Link>

          <p className="text-muted-foreground flex items-center gap-2 text-sm">
            <UserRound className="size-4 shrink-0" aria-hidden="true" />
            {actor.isAdmin && b.userId ? (
              <Link href={`/users/${b.userId}`} className="text-foreground min-w-0 break-words hover:underline">
                {passenger}
              </Link>
            ) : (
              <span className="min-w-0 break-words">{passenger}</span>
            )}
          </p>

          {showQueue ? (
            <div className="bg-sky-soft text-sky-foreground rounded-xl px-3 py-2">
              <QueuePosition bookingId={b.id} priority={b.priority} actor={actor} />
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t-2 border-dashed p-3 sm:justify-end sm:px-4">
        {b.status === 'Pending' ? (
          <CancelDialog booking={b} actor={actor} triggerClassName="flex-1 sm:flex-none" />
        ) : null}
        {terminable ? (
          <>
            {b.ticketLink ? (
              <Button asChild variant="outline" className="h-11 flex-1 sm:flex-none">
                <a href={b.ticketLink} target="_blank" rel="noopener noreferrer">
                  <Ticket aria-hidden="true" />
                  {t('card.viewTicket')}
                </a>
              </Button>
            ) : null}
            <TerminateDialog booking={b} actor={actor} triggerClassName="flex-1 sm:flex-none" />
          </>
        ) : null}
        {b.status === 'Buying' && actor.isAdmin ? <RevertButton booking={b} className="flex-1 sm:flex-none" /> : null}
        {actor.isAdmin && b.status === 'RequireManualIntervention' ? (
          <ManualInterventionActions booking={b} className="flex-1 sm:flex-none" />
        ) : null}
        <Button asChild variant="secondary" className="h-11 flex-1 sm:flex-none">
          <Link href={detailHref}>
            {t('row.viewDetails')}
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </li>
  );
}
