'use client';
import { Info, Loader2, PartyPopper, RotateCw, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { browserApi } from '@/lib/api/browser';
import type { BookingQueueRes } from '@/lib/api/core/data-contracts';
import { callApi } from '@/lib/api/problem';
import { queueView } from './queue';
import type { Actor } from './types';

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
  const [queue, setQueue] = useState<BookingQueueRes | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    // same guard as GET Booking/{id}: users scope to their own id, admins omit it
    const r = await callApi(
      () => browserApi().vBookingQueueDetail(bookingId, '1', { userId: actor.isAdmin ? undefined : actor.userId }),
      t('loadError'),
    );
    if (r.ok) {
      setQueue(r.data);
      setFailed(false);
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
      className="text-muted-foreground size-8"
      disabled={loading}
      onClick={refresh}
      aria-label={t('refresh')}
    >
      {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RotateCw aria-hidden="true" />}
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
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        <span className="sr-only">{t('refresh')}</span>
      </div>
    ) : null;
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
            className="text-muted-foreground size-8"
            aria-label={t('tooltip')}
          >
            <Info aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="max-w-72 text-sm">{t('tooltip')}</PopoverContent>
      </Popover>
      {refreshButton}
    </div>
  );
}
