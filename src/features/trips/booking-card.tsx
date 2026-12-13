'use client';
import { ChevronRight, Ticket, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/use-format';
import type { BookingPrincipalRes } from '@/lib/api/core/data-contracts';
import { fromZincDateString } from '@/features/purchase/schema';
import { ReleaseBadge } from '@/features/schedules/release-badge';
import { ManualInterventionActions, RevertButton } from './admin-actions';
import { CancelDialog } from './cancel-dialog';
import { QueuePosition } from './queue-position';
import { canTerminate, isQueued } from './status';
import { TerminateDialog } from './terminate-dialog';
import { PriorityBadge, RouteTitle, StatusPill } from './trip-bits';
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
}: {
  booking: BookingPrincipalRes;
  actor: Actor;
  awaitingRelease: boolean;
  /** server clock for the terminate cutoff, so SSR and hydration agree */
  now: number;
}) {
  const t = useTranslations('bookingActions');
  const f = useFormat();
  const date = fromZincDateString(b.date);
  const passenger = `${b.passenger.fullName ?? ''} (${b.passenger.passportNumber ?? ''})`;
  // queue position on the user's own rows only: the admin list shows other users' bookings
  const showQueue = !actor.isAdmin && isQueued(b.status);
  const terminable = b.status === 'Completed' && canTerminate(b.date, b.time, new Date(now));
  const detailHref = `/bookings/${b.id}`;

  return (
    <li
      className="bg-card flex flex-col rounded-2xl border shadow-xs"
      data-testid="booking-card"
      data-status={b.status}
      data-booking-id={b.id}
    >
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <Link
            href={detailHref}
            className="focus-visible:ring-ring min-w-0 rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <p className="tabular text-xl font-semibold tracking-tight">
              <span className="whitespace-nowrap">
                {date ? f.calendarDate(date, { weekday: 'short', day: 'numeric', month: 'short' }) : b.date}
              </span>
              <span className="text-muted-foreground font-normal"> · </span>
              <span className="whitespace-nowrap">{b.time ? f.clock(b.time, { hourCycle: 'h12' }) : ''}</span>
            </p>
            <p className="text-muted-foreground mt-0.5 text-sm font-medium">
              <RouteTitle direction={b.direction} />
            </p>
          </Link>
          <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:flex-col sm:items-end">
            <StatusPill status={b.status} />
            {b.priority ? <PriorityBadge /> : null}
            {awaitingRelease ? <ReleaseBadge /> : null}
          </div>
        </div>

        <p className="flex items-center gap-2 text-sm">
          <UserRound className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
          {actor.isAdmin && b.userId ? (
            <Link href={`/users/${b.userId}`} className="min-w-0 break-words hover:underline">
              {passenger}
            </Link>
          ) : (
            <span className="min-w-0 break-words">{passenger}</span>
          )}
        </p>

        {showQueue ? (
          <div className="bg-muted/60 rounded-xl px-3 py-2">
            <QueuePosition bookingId={b.id} priority={b.priority} actor={actor} />
          </div>
        ) : null}
      </div>

      <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-b-2xl border-t p-3 sm:justify-end sm:px-5">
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
        <Button asChild className="h-11 flex-1 sm:flex-none">
          <Link href={detailHref}>
            {t('row.viewDetails')}
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </li>
  );
}
