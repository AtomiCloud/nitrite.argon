'use client';
import { ArrowLeft, Check, Loader2, Ticket } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/use-format';
import type { BookingRes } from '@/lib/api/core/data-contracts';
import { fromZincDateString } from '@/features/purchase/schema';
import { ReleaseBadge } from '@/features/schedules/release-badge';
import { isKtmbCheckProminent } from '@/lib/ktmb_check';
import { cn } from '@/lib/utils';
import { ManualInterventionActions, RevertButton } from './admin-actions';
import { CancelDialog } from './cancel-dialog';
import { KtmbCheck } from './ktmb-check';
import { PrioritizeDialog } from './prioritize-dialog';
import { QueuePosition } from './queue-position';
import { canTerminate, isEnded, isQueued, progress, type StepState } from './status';
import { TerminateDialog } from './terminate-dialog';
import { PriorityBadge, RouteTitle, StatusPill } from './trip-bits';
import type { Actor } from './types';

const DOT: Record<StepState, string> = {
  done: 'bg-success text-white',
  current: 'bg-primary text-primary-foreground ring-primary/25 ring-4',
  attention: 'bg-warning text-foreground ring-warning/30 ring-4',
  upcoming: 'bg-muted text-muted-foreground border',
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
                'absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2',
                state === 'upcoming' ? 'bg-border' : 'bg-success',
              )}
            />
          ) : null}
          <span
            className={cn(
              'relative z-10 flex size-8 items-center justify-center rounded-full text-sm font-semibold',
              DOT[state],
            )}
            data-state={state}
          >
            {state === 'done' ? (
              <Check className="size-4" aria-hidden="true" />
            ) : state === 'current' ? (
              <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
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
    <section
      className={cn('bg-card flex flex-col gap-4 rounded-2xl border p-5 shadow-xs', className)}
      data-testid={testId}
    >
      {title ? <h2 className="text-base font-semibold">{title}</h2> : null}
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
  now,
  backHref,
}: {
  data: BookingRes;
  awaitingRelease: boolean;
  actor: Actor;
  now: number;
  backHref: string;
}) {
  const t = useTranslations('bookingActions.card');
  const td = useTranslations('trips.detail');
  const tg = useTranslations('passengers.gender');
  const ts = useTranslations('status.booking');
  const f = useFormat();
  const b = data.principal;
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

  return (
    <div className="flex flex-col gap-4">
      <Button asChild variant="ghost" className="-ml-3 h-11 w-fit">
        <Link href={backHref}>
          <ArrowLeft aria-hidden="true" />
          {td('back')}
        </Link>
      </Button>

      <section
        className="rounded-2xl bg-[image:var(--hero)] p-5 text-white shadow-sm sm:p-6"
        data-testid="booking-summary"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm text-white/75">{td('trip')}</p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              <RouteTitle direction={b.direction} />
            </h1>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <StatusPill status={b.status} className="ring-2 ring-white/70" />
            {b.priority ? <PriorityBadge /> : null}
            {awaitingRelease ? <ReleaseBadge /> : null}
          </div>
        </div>
        <p className="tabular mt-4 text-xl font-semibold sm:text-2xl">
          <span className="whitespace-nowrap">
            {date
              ? f.calendarDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
              : b.date}
          </span>
          <span className="font-normal text-white/70"> · </span>
          <span className="whitespace-nowrap">{b.time ? f.clock(b.time, { hourCycle: 'h12' }) : ''}</span>
        </p>
        <p className="mt-1 text-sm text-white/75">{t('started', { datetime: f.dateTime(b.createdAt) })}</p>
      </section>

      {ended ? (
        <Card testId="status-on">
          <p className="text-center text-base font-semibold">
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
            <div className="bg-muted/60 rounded-xl px-3 py-2">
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
                <PrioritizeDialog booking={b} actor={actor} triggerClassName="w-full sm:w-auto" />
                <CancelDialog booking={b} actor={actor} triggerClassName="w-full sm:w-auto" />
              </>
            ) : null}
            {terminable ? <TerminateDialog booking={b} actor={actor} triggerClassName="w-full sm:w-auto" /> : null}
            {actor.isAdmin && b.status === 'Buying' ? <RevertButton booking={b} className="w-full sm:w-auto" /> : null}
            {actor.isAdmin && b.status === 'RequireManualIntervention' ? (
              <ManualInterventionActions booking={b} className="w-full sm:w-auto" />
            ) : null}
          </div>
        </Card>
      ) : null}

      {prominent ? ktmb : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title={td('passenger')} testId="passenger-card">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-lg font-semibold break-words">{b.passenger.fullName}</p>
              <p className="text-muted-foreground tabular text-sm uppercase">{b.passenger.passportNumber}</p>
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
                    <span className="text-muted-foreground block text-xs font-normal">{data.user.email}</span>
                  ) : null}
                </dd>
              </>
            ) : null}
          </dl>
        </Card>

        {b.status === 'Completed' ? (
          <Card title={t('ticketInformation')} testId="ticket-card">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">{td('ticketNo')}</dt>
              <dd className="tabular text-right font-medium">{b.ticketNo ?? '—'}</dd>
              <dt className="text-muted-foreground">{td('bookingNo')}</dt>
              <dd className="tabular text-right font-medium">{b.bookingNo ?? '—'}</dd>
            </dl>
            {b.ticketLink ? (
              <Button asChild className="h-11 w-full">
                <a href={b.ticketLink} target="_blank" rel="noopener noreferrer">
                  <Ticket aria-hidden="true" />
                  {t('viewTicket')}
                </a>
              </Button>
            ) : null}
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
