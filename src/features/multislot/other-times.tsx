'use client';
import { Clock3, Plus, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/use-format';
import { cn } from '@/lib/utils';
import type { Direction } from '@/features/schedules/query';
import type { SlotChipsPort } from './chips-api';
import { TimeSheet } from './time-sheet';
import { isMultiTime, sortedTimes, type TripTimes } from './times';

/** "8:30 AM · 9:00 AM · 9:30 AM": every time of the trip, earliest first. */
export function TimesList({
  trip,
  className,
}: {
  trip: Pick<TripTimes, 'time' | 'alternativeTimes'>;
  className?: string;
}) {
  const f = useFormat();
  return (
    <span className={className} data-testid="trip-times">
      {sortedTimes(trip)
        .map(x => f.clock(x, { hourCycle: 'h12' }))
        .join(' · ')}
    </span>
  );
}

/**
 * The summary of a multi-time trip: all its times and what that means ("we buy the first one that frees up. You get
 * one ticket."). The price is NOT here: it is shown once, in the price summary.
 */
export function SlotsSummary({
  trip,
  className,
}: {
  trip: Pick<TripTimes, 'time' | 'alternativeTimes'>;
  className?: string;
}) {
  const t = useTranslations('purchaseFlow.multiSlot');
  if (!isMultiTime(trip)) return null;
  return (
    <p className={cn('text-sm', className)} data-testid="slots-summary">
      <TimesList trip={trip} className="font-semibold" /> — {t('summary')}
    </p>
  );
}

/**
 * "Other times that work for you" on the checkout trip card and on each cart line. Hidden by the caller while zinc has
 * multi-time off. `onChange` gets the extra times (the trip's own time is never in the list).
 */
export function OtherTimes({
  trip,
  ownPrice,
  max,
  onChange,
  port,
  className,
  testId = 'other-times',
}: {
  trip: { date: string; direction: string; time: string; alternativeTimes?: string[] };
  ownPrice?: number | null;
  max: number;
  onChange: (extras: string[]) => void;
  port?: SlotChipsPort;
  className?: string;
  testId?: string;
}) {
  const t = useTranslations('purchaseFlow.multiSlot');
  const [open, setOpen] = useState(false);
  const extras = trip.alternativeTimes ?? [];
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <div className={cn('flex flex-col gap-2', className)} data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-t`} className="flex items-center gap-2 text-sm font-semibold">
          <Clock3 className="text-muted-foreground size-4" aria-hidden="true" />
          {t('title')}
        </p>
        <Button
          ref={opener}
          type="button"
          size="sm"
          variant="outline"
          className="h-11 md:h-11"
          onClick={() => setOpen(true)}
          aria-describedby={`${id}-t`}
          data-testid="other-times-open"
        >
          {extras.length === 0 ? <Plus aria-hidden="true" /> : null}
          {extras.length === 0 ? t('add') : t('change')}
        </Button>
      </div>
      {extras.length === 0 ? <p className="text-muted-foreground text-sm">{t('hint', { count: max - 1 })}</p> : null}
      <SlotsSummary trip={trip} className="bg-sky-soft text-sky-foreground rounded-xl px-3 py-2" />
      <TimeSheet
        open={open}
        onOpenChange={setOpen}
        trip={{ date: trip.date, direction: trip.direction as Direction, time: trip.time }}
        ownPrice={ownPrice}
        selected={extras}
        max={max}
        onApply={onChange}
        returnFocusRef={opener}
        port={port}
      />
    </div>
  );
}

/**
 * "Keep us on the same train" for 2+ passengers on the same times. On by default (the owner's group-together default;
 * zinc's own default is off, so what is sent is explicit). The limit is said plainly BEFORE booking.
 */
export function PartySwitch({
  names,
  checked,
  onChange,
  className,
}: {
  names: string[];
  checked: boolean;
  onChange: (on: boolean) => void;
  className?: string;
}) {
  const t = useTranslations('purchaseFlow.multiSlot.party');
  const id = useId();
  return (
    <section className={cn('surface flex flex-col gap-2 p-4', className)} data-testid="party-switch">
      <div className="flex items-start justify-between gap-3">
        <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-0.5">
          <span className="flex items-center gap-2 text-base font-semibold">
            <Users className="size-4 shrink-0" aria-hidden="true" />
            {t('title')}
          </span>
          <span className="text-muted-foreground text-sm break-words">{names.join(', ')}</span>
        </label>
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          // the switch is 28px tall: a 44px touch area around it
          className="relative after:absolute after:-inset-x-2 after:-inset-y-2.5 after:content-['']"
          data-testid="party-switch-input"
        />
      </div>
      <p className="text-muted-foreground text-sm" data-testid="party-limit">
        {checked ? t('limit') : t('offLimit')}
      </p>
    </section>
  );
}
