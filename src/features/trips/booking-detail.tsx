'use client';
import { ArrowLeft, Check, Ticket } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Mascot, type MascotMood } from '@/components/brand/mascot';
import { StatusBadge } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { useFormat } from '@/hooks/use-format';
import type { BookingWithUser } from './model';
import { fromZincDateString } from '@/features/purchase/schema';
import { isMaskedFor } from '@/features/pii/logic';
import { useRevealedBooking, useRevealedEmail } from '@/features/pii/overlay';
import { PiiText } from '@/features/pii/pii-text';
import { RevealButton } from '@/features/pii/reveal-button';
import { ScopedAccessButton } from '@/features/pii/scoped-access';
import { TicketRepairDialog } from './ticket-repair';
import { isKtmbCheckProminent } from '@/lib/ktmb_check';
import { cn } from '@/lib/utils';
import { ManualInterventionActions, RevertButton } from './admin-actions';
import { CancelDialog } from './cancel-dialog';
import { KtmbCheck } from './ktmb-check';
import { PrioritizeDialog } from './prioritize-dialog';
import { QueuePosition } from './queue-position';
import { AdminSlotsCard, SlotsLine } from './slots-view';
import { canTerminate, isEnded, isQueued, progress, type StepState } from './status';
import { TerminateDialog } from './terminate-dialog';
import { PriorityBadge, RouteTitle, StatusNote, StatusPill } from './trip-bits';
import type { Actor } from './types';
import { BrandLoader } from '@/components/brand/brand-loader';

const DOT: Record<StepState, string> = {
  done: 'bg-success text-white',
  current: 'bg-sky text-white ring-sky/25 ring-4',
  attention: 'bg-warning text-foreground ring-warning/30 ring-4',
  upcoming: 'bg-secondary text-muted-foreground border-2',
};

/** Status stepper (Mobbin refs: DoorDash order progress, Erewhon status steps). */
function Stepper({ status }: { status: string | null | undefined }) {
  const ts = useTranslations('status.booking');
  const steps = progress(status);
  if (steps == null) return null;
  return (
    <ol className="grid grid-cols-3" aria-label={ts(status as never)} data-testid="stepper">
      {steps.map(({ step, state }, i) => (
        <li
          key={step}
          className="relative flex flex-col items-center gap-2 text-center"
          aria-current={state === 'current' || state === 'attention' ? 'step' : undefined}
        >
          {i > 0 ? (
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-[18px] right-1/2 h-1 w-full -translate-y-1/2 rounded-full',
                state === 'upcoming' ? 'bg-border' : 'bg-success',
              )}
            />
          ) : null}
          <span
            className={cn(
              'font-display relative z-10 flex size-9 items-center justify-center rounded-full text-sm font-extrabold',
              DOT[state],
            )}
            data-state={state}
          >
            {state === 'done' ? (
              <Check className="size-4" aria-hidden="true" />
            ) : state === 'current' ? (
              <BrandLoader className="size-4" />
            ) : (
              i + 1
            )}
          </span>
          <span className={cn('text-xs font-medium sm:text-sm', state === 'upcoming' && 'text-muted-foreground')}>
            {ts(step)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Card({
  title,
  children,
  className,
  testId,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <section className={cn('surface flex flex-col gap-4 p-5', className)} data-testid={testId}>
      {title ? <h2 className="text-lg font-extrabold">{title}</h2> : null}
      {children}
    </section>
  );
}

/**
 * /bookings/[booking_id]. Same view for admin and user (argon Booking.svelte):
 * summary + stepper, the actions that apply to this status, passenger, ticket
 * or "<status> on <date>", and (admin) the read-only KTMB account check, which
 * moves above the passenger when the booking is Recovering/Duplicate.
 */
export function BookingDetail({
  data,
  awaitingRelease,
  actor,
  walletPurchase,
  now,
  backHref,
}: {
  data: BookingWithUser;
  awaitingRelease: boolean;
  actor: Actor;
  /** zinc Payment/features walletPurchase (gates the paid priority upgrade) */
  walletPurchase: boolean;
  now: number;
  backHref: string;
}) {
  const t = useTranslations('bookingActions.card');
  const td = useTranslations('trips.detail');
  const tg = useTranslations('passengers.gender');
  const ts = useTranslations('status.booking');
  const f = useFormat();
  // staff see another user's passenger and email masked until they reveal that user (src/features/pii)
  const ownerId = data.booking.userId ?? data.user?.id;
  const masked = isMaskedFor(actor, ownerId);
  const { booking: b, revealed } = useRevealedBooking(data.booking, masked);
  const ownerEmail = useRevealedEmail(ownerId, masked);
  const date = fromZincDateString(b.date);
  const expiry = fromZincDateString(b.passenger.passportExpiry);
  const prominent = isKtmbCheckProminent(b.status);
  const ended = isEnded(b.status);
  const terminable = b.status === 'Completed' && canTerminate(b.date, b.time, new Date(now));
  const hasActions =
    b.status === 'Pending' ||
    terminable ||
    (actor.isAdmin && (b.status === 'Buying' || b.status === 'RequireManualIntervention'));

  const ktmb = actor.isAdmin ? <KtmbCheck booking={b} /> : null;
  const wToJ = b.direction === 'WToJ';
  const live = b.status === 'Pending' || b.status === 'Buying';
  const mood: MascotMood =
    b.status === 'Completed'
      ? 'cheer'
      : b.status === 'RequireManualIntervention' || b.status === 'Recovering'
        ? 'worried'
        : live
          ? 'loading' // we are watching KTMB for this one
          : ended
            ? 'sleepy'
            : 'idle';

  return (
    <div className="flex flex-col gap-4">
      <Button asChild variant="ghost" className="-ml-3 h-11 w-fit">
        <Link href={backHref}>
          <ArrowLeft aria-hidden="true" />
          {td('back')}
        </Link>
      </Button>

      <section
        className="bg-card text-card-foreground border-ink shadow-pop-lg page-enter relative rounded-[1.5rem] border-2"
        data-testid="booking-summary"
      >
        <div className="bg-block text-block-foreground flex flex-wrap items-center justify-between gap-2 rounded-t-[1.35rem] px-5 py-3 sm:px-6">
          <p className="text-xs font-bold tracking-[0.16em] uppercase opacity-80">{td('trip')}</p>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <StatusPill status={b.status} />
            {b.priority ? <PriorityBadge /> : null}
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto] items-end gap-3 px-5 pt-5 pb-6 sm:px-6">
          <div className="flex min-w-0 flex-col gap-3">
            {/* big station codes (FocusFlight boarding-pass ref) */}
            <div
              aria-hidden="true"
              className="font-display flex items-center gap-3 text-4xl leading-none font-extrabold tracking-tight sm:text-6xl"
            >
              <span>{wToJ ? 'WDL' : 'JBS'}</span>
              <span className="text-muted-foreground relative h-0 flex-1 border-t-[3px] border-dashed">
                {live ? (
                  <span className="train-run bg-catch border-ink absolute -top-[9px] left-1/2 size-4 rounded-full border-2" />
                ) : null}
              </span>
              <span>{wToJ ? 'JBS' : 'WDL'}</span>
            </div>
            <h1 className="text-lg font-extrabold sm:text-xl">
              <RouteTitle direction={b.direction} />
            </h1>
            <StatusNote booking={b} card={actor.card ?? null} awaitingRelease={awaitingRelease} />
            <SlotsLine booking={b} className="-mt-1" />
            <p className="font-display tabular text-2xl font-extrabold sm:text-3xl">
              <span className="whitespace-nowrap">
                {date
                  ? f.calendarDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
                  : b.date}
              </span>
              <span className="text-muted-foreground hidden font-normal sm:inline"> · </span>
              <span className="text-catch-deep dark:text-catch block whitespace-nowrap sm:inline">
                {b.time ? f.clock(b.time, { hourCycle: 'h12' }) : ''}
              </span>
            </p>
          </div>
          {/* the page's largest image (its LCP): fetched early, and sized to what is drawn (80px phone, 128px from sm) */}
          <Mascot mood={mood} priority className="-mb-2 w-20 sm:w-32" sizes="(min-width: 640px) 128px, 80px" />
        </div>

        {/* perforation */}
        <div aria-hidden="true" className="relative h-0">
          <span className="bg-background border-ink absolute -top-3 -left-[14px] size-6 rounded-full border-2 [clip-path:inset(0_0_0_50%)]" />
          <span className="bg-background border-ink absolute -top-3 -right-[14px] size-6 rounded-full border-2 [clip-path:inset(0_50%_0_0)]" />
          <span className="border-border absolute inset-x-5 top-0 border-t-2 border-dashed" />
        </div>
        <p className="text-muted-foreground px-5 py-3 text-sm sm:px-6">
          {t('started', { datetime: f.dateTime(b.createdAt) })}
        </p>

        {b.status === 'Completed' ? (
          <span
            aria-hidden="true"
            className="stamp-in bg-success text-background border-ink shadow-pop font-display absolute -top-7 left-[calc(50%-2.5rem)] flex size-20 flex-col items-center justify-center rounded-full border-2 text-center text-[11px] leading-tight font-extrabold uppercase sm:left-[calc(50%-3rem)] sm:size-24 sm:text-xs"
          >
            <Check className="size-6" />
            {ts('Completed')}
          </span>
        ) : null}
      </section>

      {ended ? (
        <Card testId="status-on">
          <p className="font-display text-center text-lg font-bold">
            {t('statusOn', {
              status: ts(b.status as never),
              datetime: b.completedAt ? f.dateTime(b.completedAt) : '—',
            })}
          </p>
        </Card>
      ) : (
        <Card title={td('progress')}>
          <Stepper status={b.status} />
          {isQueued(b.status) ? (
            <div className="bg-sky-soft text-sky-foreground rounded-xl px-3 py-2">
              <QueuePosition bookingId={b.id} priority={b.priority} actor={actor} />
            </div>
          ) : null}
        </Card>
      )}

      {hasActions ? (
        <Card title={t('actions')} testId="booking-actions">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {b.status === 'Pending' ? (
              <>
                <PrioritizeDialog
                  booking={b}
                  actor={actor}
                  walletPurchase={walletPurchase}
                  triggerClassName="w-full sm:w-auto"
                />
                <CancelDialog
                  key={revealed ? 'revealed' : 'masked'}
                  booking={data.booking}
                  actor={actor}
                  triggerClassName="w-full sm:w-auto"
                />
              </>
            ) : null}
            {terminable ? (
              <TerminateDialog
                key={revealed ? 'revealed' : 'masked'}
                booking={data.booking}
                actor={actor}
                triggerClassName="w-full sm:w-auto"
              />
            ) : null}
            {actor.isAdmin && b.status === 'Buying' && !b.payStartedAt ? (
              <RevertButton booking={b} className="w-full sm:w-auto" />
            ) : null}
            {actor.isAdmin && b.status === 'RequireManualIntervention' ? (
              <ManualInterventionActions booking={b} className="w-full sm:w-auto" />
            ) : null}
          </div>
        </Card>
      ) : null}

      {actor.isAdmin ? <AdminSlotsCard booking={b} /> : null}

      {prominent ? ktmb : null}

      <div className={cn('grid gap-4', b.status === 'Completed' && 'md:grid-cols-2')}>
        <Card title={td('passenger')} testId="passenger-card">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-display text-xl font-extrabold break-words" data-testid="passenger-name">
                <PiiText value={b.passenger.fullName} masked={masked} revealed={revealed} />
              </p>
              <p className="text-muted-foreground tabular text-sm uppercase" data-testid="passenger-passport">
                <PiiText value={b.passenger.passportNumber} masked={masked} revealed={revealed} />
              </p>
            </div>
            <StatusBadge tone={b.passenger.gender === 'M' ? 'info' : 'warning'}>
              {b.passenger.gender === 'M'
                ? tg('male')
                : b.passenger.gender === 'F'
                  ? tg('female')
                  : (b.passenger.gender ?? '')}
            </StatusBadge>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t('passportExpiresOn')}</dt>
            <dd className="text-right font-medium">{expiry ? f.calendarDate(expiry, { dateStyle: 'medium' }) : '—'}</dd>
            {actor.isAdmin && data.user ? (
              <>
                <dt className="text-muted-foreground">{t('owner')}</dt>
                <dd className="text-right font-medium break-words">
                  <Link href={`/users/${data.user.id}`} className="text-primary underline underline-offset-2">
                    {data.user.username || data.user.id}
                  </Link>
                  {data.user.email ? (
                    <span className="text-muted-foreground block text-xs font-normal" data-testid="owner-email">
                      <PiiText value={ownerEmail ?? data.user.email} masked={masked} revealed={ownerEmail !== null} />
                    </span>
                  ) : null}
                </dd>
              </>
            ) : null}
          </dl>
          {masked &&
          (b.status === 'RequireManualIntervention' || b.status === 'Terminated' || b.status === 'Refunded') ? (
            <ScopedAccessButton bookingId={b.id} status={b.status} className="h-11 w-full sm:w-auto" />
          ) : null}
          {masked && ownerId ? (
            <RevealButton
              userId={ownerId}
              who={data.booking.passenger.fullName ?? undefined}
              className="w-full sm:w-auto"
            />
          ) : null}
        </Card>

        {b.status === 'Completed' ? (
          <Card title={t('ticketInformation')} testId="ticket-card">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">{td('ticketNo')}</dt>
              <dd className="tabular flex items-center justify-end gap-1 text-right font-mono font-semibold">
                {b.ticketNo ?? '—'}
                {b.ticketNo ? <CopyButton value={b.ticketNo} label={td('copyTicketNo')} /> : null}
              </dd>
              <dt className="text-muted-foreground">{td('bookingNo')}</dt>
              <dd className="tabular flex items-center justify-end gap-1 text-right font-mono font-semibold">
                {b.bookingNo ?? '—'}
                {b.bookingNo ? <CopyButton value={b.bookingNo} label={td('copyBookingNo')} /> : null}
              </dd>
            </dl>
            {b.ticketLink ? (
              <Button asChild variant="catch" className="h-11 w-full">
                <a href={b.ticketLink} target="_blank" rel="noopener noreferrer">
                  <Ticket aria-hidden="true" />
                  {t('viewTicket')}
                </a>
              </Button>
            ) : masked ? (
              // zinc sends staff no ticket link: ticket repair (audited, no username) is how they get it
              <ScopedAccessButton bookingId={b.id} status={b.status} className="h-11 w-full" />
            ) : null}
            {actor.isAdmin ? <TicketRepairDialog bookingId={b.id} className="h-11 w-full" /> : null}
            {b.completedAt ? (
              <p className="text-muted-foreground text-sm">
                {t('completedOn', { datetime: f.dateTime(b.completedAt) })}
              </p>
            ) : null}
          </Card>
        ) : null}
      </div>

      {!prominent ? ktmb : null}
    </div>
  );
}
