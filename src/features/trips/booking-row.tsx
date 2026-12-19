'use client';
import { ChevronRight, Ticket, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { RowCell, RowHead, RowHeadCell, RowItem, RowLink } from '@/components/data/row-list';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import type { Booking } from './model';
import { fromZincDateString } from '@/features/purchase/schema';
import { isMaskedFor } from '@/features/pii/logic';
import { useRevealedBooking } from '@/features/pii/overlay';
import { useReveals } from '@/features/pii/reveal-provider';
import { PiiText } from '@/features/pii/pii-text';
import { RevealButton } from '@/features/pii/reveal-button';
import { ScopedAccessButton } from '@/features/pii/scoped-access';
import { ManualInterventionActions, RevertButton } from './admin-actions';
import { CancelDialog } from './cancel-dialog';
import { QueuePosition } from './queue-position';
import { AdminTimes, SlotsLine } from './slots-view';
import { canTerminate, isQueued } from './status';
import { TerminateDialog } from './terminate-dialog';
import { PriorityBadge, RouteTitle, StatusNote, StatusPill } from './trip-bits';
import type { Actor } from './types';

/** Desktop columns of the trips list: date stub · departure · passenger · status · actions. */
export const BOOKING_COLS = 'auto minmax(10.5rem,1fr) minmax(8rem,0.8fr) minmax(11rem,1.6fr) minmax(19.5rem,23rem)';

/** Compact row actions: 44px on phones (thumb), 36px in the dense desktop row. */
const ACTION = 'lg:h-9 lg:rounded-lg lg:px-3 lg:text-[13px]';

export function BookingListHead() {
  const t = useTranslations('trips.list');
  return (
    <RowHead>
      <RowHeadCell>{t('colDate')}</RowHeadCell>
      <RowHeadCell>{t('colDeparture')}</RowHeadCell>
      <RowHeadCell>{t('colPassenger')}</RowHeadCell>
      <RowHeadCell>{t('colStatus')}</RowHeadCell>
      <RowHeadCell align="end">{t('colActions')}</RowHeadCell>
    </RowHead>
  );
}

/**
 * One trip as a row (BunnyBooker's single-column bookings list). Desktop: the
 * columns line up under `BookingListHead`. Phone: date stub left, time + route,
 * passenger, then the status chips and the actions full width.
 */
export function BookingRow({
  booking: listed,
  actor,
  awaitingRelease,
  now,
}: {
  booking: Booking;
  actor: Actor;
  awaitingRelease: boolean;
  /** server clock for the terminate cutoff, so SSR and hydration agree */
  now: number;
}) {
  const t = useTranslations('bookingActions');
  const tPii = useTranslations('adminOps.pii');
  const f = useFormat();
  // staff see other users' passenger details masked until they reveal that user (src/features/pii)
  const masked = isMaskedFor(actor, listed.userId);
  const { booking: b, revealed } = useRevealedBooking(listed, masked);
  // confirmation dialogs keep what the screen showed BEFORE any reveal: a typed name or a toast must never carry a
  // revealed name past the life of the grant
  const dialogBooking = masked ? listed : b;
  // a reveal covers the newest 200 bookings: an older one of the same customer stays masked, and says so
  const reveals = useReveals();
  const notIncluded = masked && !revealed && !!listed.userId && reveals.get(listed.userId) !== null;
  const date = fromZincDateString(b.date);
  // queue position on the user's own rows only: the admin list shows other users' bookings
  const showQueue = !actor.isAdmin && isQueued(b.status);
  const terminable = b.status === 'Completed' && canTerminate(b.date, b.time, new Date(now));
  const detailHref = `/bookings/${b.id}`;
  const gone = b.status === 'Cancelled' || b.status === 'Refunded' || b.status === 'Terminated';

  return (
    <RowItem
      className="active:bg-secondary/70"
      data-testid="booking-card"
      data-status={b.status}
      data-booking-id={b.id}
    >
      {/* calendar stub (Klook trips ref) */}
      <RowCell area="lead">
        <div
          aria-hidden="true"
          className={cn(
            'flex w-14 flex-col items-center justify-center rounded-xl py-1.5 text-center',
            gone ? 'bg-secondary text-muted-foreground' : 'bg-primary text-primary-foreground',
          )}
        >
          {date ? (
            <>
              <span className="text-[11px] leading-tight font-bold uppercase opacity-85">
                {f.calendarDate(date, { weekday: 'short' })}
              </span>
              <span className="font-display tabular text-xl leading-none font-extrabold">
                {f.calendarDate(date, { day: 'numeric' })}
              </span>
              <span className="text-[11px] leading-tight font-bold uppercase opacity-85">
                {f.calendarDate(date, { month: 'short' })}
              </span>
            </>
          ) : (
            <span className="text-xs font-bold">{b.date}</span>
          )}
        </div>
      </RowCell>

      <RowCell area="title">
        <RowLink href={detailHref} className="block hover:no-underline">
          <span
            className={cn(
              'font-display tabular block text-[1.4rem] leading-none font-extrabold tracking-tight whitespace-nowrap',
              gone && 'text-muted-foreground decoration-catch/70 line-through decoration-2',
            )}
          >
            <span className="sr-only">
              {date ? f.calendarDate(date, { weekday: 'short', day: 'numeric', month: 'short' }) : b.date} ·{' '}
            </span>
            {actor.isAdmin ? <AdminTimes booking={b} /> : b.time ? f.clock(b.time, { hourCycle: 'h12' }) : ''}
          </span>
          <span className="mt-1 block text-sm font-semibold">
            <RouteTitle direction={b.direction} className="lg:flex-nowrap" />
          </span>
        </RowLink>
      </RowCell>

      <RowCell area="sub" interactive={actor.isAdmin && !!b.userId}>
        <div className="flex items-start gap-1.5 text-sm">
          <UserRound className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 lg:flex-col">
            {actor.isAdmin && b.userId ? (
              <Link href={`/users/${b.userId}`} className="min-w-0 font-semibold break-words hover:underline">
                <PiiText value={b.passenger.fullName} masked={masked} revealed={revealed} />
              </Link>
            ) : (
              <span className="min-w-0 font-semibold break-words">{b.passenger.fullName}</span>
            )}
            <PiiText
              value={b.passenger.passportNumber}
              masked={masked}
              revealed={revealed}
              className="text-muted-foreground tabular text-xs tracking-wide"
            />
            {notIncluded ? (
              <span className="text-muted-foreground text-xs" data-testid="reveal-not-included">
                {tPii('notIncluded')}
              </span>
            ) : null}
          </span>
          {masked && b.userId ? (
            <RevealButton
              userId={b.userId}
              who={listed.passenger.fullName ?? undefined}
              iconOnly
              variant="ghost"
              className="-my-2 -me-1.5"
            />
          ) : null}
        </div>
      </RowCell>

      <RowCell
        area="tags"
        interactive
        className="flex flex-wrap items-center gap-1.5 lg:flex-col lg:items-start lg:gap-2"
      >
        <div className="contents lg:flex lg:flex-wrap lg:items-center lg:gap-1.5">
          <StatusPill status={b.status} className="whitespace-normal" />
          {b.priority ? <PriorityBadge /> : null}
        </div>
        <SlotsLine booking={b} />
        <StatusNote
          booking={b}
          card={actor.card ?? null}
          awaitingRelease={awaitingRelease}
          className="w-fit max-w-full"
        />
        {showQueue ? (
          <div className="bg-sky-soft text-sky-foreground w-fit max-w-full rounded-xl px-3 py-1 text-sm">
            <QueuePosition bookingId={b.id} priority={b.priority} actor={actor} />
          </div>
        ) : null}
      </RowCell>

      <RowCell area="actions" interactive>
        {b.status === 'Pending' ? (
          <CancelDialog
            key={revealed ? 'revealed' : 'masked'}
            booking={dialogBooking}
            actor={actor}
            triggerClassName={ACTION}
          />
        ) : null}
        {terminable ? (
          <>
            {b.ticketLink ? (
              <Button asChild variant="outline" className={cn('h-11', ACTION)}>
                <a href={b.ticketLink} target="_blank" rel="noopener noreferrer">
                  <Ticket aria-hidden="true" />
                  {t('card.viewTicket')}
                </a>
              </Button>
            ) : masked ? (
              // zinc sends staff no ticket link: ticket repair (audited, no username) is how they get it
              <ScopedAccessButton bookingId={b.id} status={b.status} className={cn('h-11', ACTION)} />
            ) : null}
            <TerminateDialog
              key={revealed ? 'revealed' : 'masked'}
              booking={dialogBooking}
              actor={actor}
              triggerClassName={ACTION}
            />
          </>
        ) : null}
        {b.status === 'Buying' && actor.isAdmin && !b.payStartedAt ? (
          <RevertButton booking={b} className={ACTION} />
        ) : null}
        {actor.isAdmin && b.status === 'RequireManualIntervention' ? (
          <>
            {masked ? <ScopedAccessButton bookingId={b.id} status={b.status} className={cn('h-11', ACTION)} /> : null}
            <ManualInterventionActions booking={b} className={ACTION} />
          </>
        ) : null}
        {/* the whole row opens the trip; on desktop this is a compact chevron, on phones a full button */}
        <Button asChild variant="ghost" className="h-11 max-lg:justify-between lg:size-9 lg:px-0">
          <Link href={detailHref} tabIndex={-1} title={t('row.viewDetails')}>
            <span className="lg:sr-only">{t('row.viewDetails')}</span>
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
      </RowCell>
    </RowItem>
  );
}
