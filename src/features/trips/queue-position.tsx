'use client';
import { Info, PartyPopper, RotateCw, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { bookingApi } from './api';
import type { BookingQueue } from './model';
import { queueView } from './queue';
import type { Actor } from './types';
import { updatedAgo } from './updated-ago';
import { useFormat } from '@/hooks/use-format';
import { BrandLoader } from '@/components/brand/brand-loader';

/**
 * Live queue position for a booking that is still queued (the parent decides
 * when to render this). Reads GET Booking/{id}/queue on mount; refresh is
 * manual (argon: no polling). Renders nothing once zinc reports no position.
 */
export function QueuePosition({
  bookingId,
  priority,
  actor,
  align = 'start',
}: {
  bookingId: string;
  priority: boolean;
  actor: Actor;
  align?: 'start' | 'center';
}) {
  const t = useTranslations('bookingActions.queue');
  const tu = useTranslations('trips.queueUpdated');
  const tb = useTranslations('busy');
  const ts = useTranslations('bookings.slots');
  const f = useFormat();
  const locale = useLocale();
  const [queue, setQueue] = useState<BookingQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // when the position was last fetched, and a clock that ticks so "Updated 12 seconds ago" stays honest
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    // same guard as GET Booking/{id}: users scope to their own id, admins omit it
    const r = await bookingApi().queue(bookingId, { userId: actor.isAdmin ? undefined : actor.userId }, t('loadError'));
    if (r.ok) {
      setQueue(r.data);
      setFailed(false);
      setUpdatedAt(Date.now());
      setNow(Date.now());
    } else {
      console.error(r.problem);
      setFailed(true);
    }
    setLoading(false);
  }, [bookingId, actor.isAdmin, actor.userId, t]);

  useEffect(() => {
    // fetch on mount, as argon's onMount(refresh)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const refreshButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground size-11 md:size-8"
      loading={loading}
      loadingLabel={tb('refreshing')}
      onClick={refresh}
      aria-label={t('refresh')}
    >
      <RotateCw aria-hidden="true" />
    </Button>
  );

  const wrap = align === 'center' ? 'justify-center' : 'justify-start';

  if (failed) {
    return (
      <div className={`text-muted-foreground flex items-center gap-1 text-sm ${wrap}`}>
        <span>{t('loadError')}</span>
        {refreshButton}
      </div>
    );
  }
  if (queue == null) {
    return loading ? (
      <div className={`text-muted-foreground flex items-center gap-2 text-sm ${wrap}`} role="status">
        <BrandLoader className="size-4" />
        <span className="sr-only">{t('refresh')}</span>
      </div>
    ) : null;
  }

  // a several-times booking waits in a queue at each of its times: show the place for every one
  if (queue.slots != null && queue.slots.length > 0) {
    return (
      <div className={`flex flex-col gap-1 text-sm ${wrap}`} data-testid="queue-slots">
        <ul className="flex flex-col gap-0.5" aria-label={ts('queueLabel')}>
          {[...queue.slots]
            .sort((a, b) => a.time.localeCompare(b.time))
            .map(s => (
              <li key={s.time} className="flex items-center gap-2" data-testid="queue-slot" data-time={s.time}>
                <span className="tabular font-semibold">{f.clock(s.time, { hourCycle: 'h12' })}</span>
                <span className="text-muted-foreground">
                  {s.position == null || s.total == null
                    ? ts('gone')
                    : s.position === 1
                      ? ts('next')
                      : ts('place', { position: s.position, total: s.total })}
                </span>
              </li>
            ))}
        </ul>
        <div className="flex items-center gap-1">
          {refreshButton}
          {updatedAt != null && now != null ? (
            <span className="text-muted-foreground text-xs" data-testid="queue-updated" aria-live="off">
              {tu('label', { when: updatedAgo((now - updatedAt) / 1000, locale) })}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  const view = queueView(queue, priority);
  if (view.kind === 'gone') return null;

  return (
    <div className={`flex flex-wrap items-center gap-x-2 text-sm ${wrap}`} data-testid="queue-position">
      {view.kind === 'next' ? (
        <span className="text-success inline-flex items-center gap-1.5 font-medium">
          <PartyPopper className="size-4" aria-hidden="true" />
          {t('next')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          <Users className="text-muted-foreground size-4" aria-hidden="true" />
          {view.kind === 'split'
            ? t(view.priority ? 'positionPriority' : 'positionStandard', { position: view.position, total: view.total })
            : t('position', { position: view.position, total: view.total })}
        </span>
      )}
      {view.kind === 'split' ? (
        <span className="text-muted-foreground text-xs">
          {t('countPriority', { n: view.priorityTotal })} · {t('countStandard', { n: view.normalTotal })}
        </span>
      ) : null}
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground size-11 md:size-8"
            aria-label={t('tooltip')}
          >
            <Info aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="max-w-72 text-sm">{t('tooltip')}</PopoverContent>
      </Popover>
      {refreshButton}
      {updatedAt != null && now != null ? (
        <span className="text-muted-foreground basis-full text-xs" data-testid="queue-updated" aria-live="off">
          {tu('label', { when: updatedAgo((now - updatedAt) / 1000, locale) })}
        </span>
      ) : null}
    </div>
  );
}
