'use client';
import { LockOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { clock, monoNow } from './logic';
import { useReveals } from './reveal-provider';

/** Re-reads the clock every second while something is revealed (a render never reads the clock itself). */
function useNow(active: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(monoNow());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/**
 * While any personal data is revealed, a small status bar says so and counts down to the re-mask, with a way to
 * hide it now. It sits above the phone tab bar and never covers the page's own buttons. Screen readers hear one
 * polite message when details open and one when they are hidden again; the ticking countdown itself is not live
 * (it would be re-read every second).
 */
export function RevealBanner() {
  const t = useTranslations('adminOps.pii.banner');
  const { live, hideAll, get } = useReveals();
  // zinc returns the newest 200 bookings per reveal: when a customer has more, older ones stay masked
  const partial = live.some(l => get(l.userId)?.truncated === true);
  const soonest = live[0]?.until ?? null;
  const now = useNow(soonest !== null);
  const [wasLive, setWasLive] = useState(false);
  if (live.length > 0 && !wasLive) setWasLive(true);
  const announce = live.length > 0 ? t('showing', { count: live.length }) : wasLive ? t('hiddenAgain') : '';

  return (
    <>
      <p role="status" className="sr-only" data-testid="reveal-announce">
        {announce}
      </p>
      {live.length === 0 ? null : (
        <div
          data-testid="reveal-banner"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-40 flex justify-center px-4 lg:bottom-4"
        >
          <div className="bg-sun text-sun-foreground border-ink shadow-pop pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-2xl border-2 py-2 ps-4 pe-2">
            <LockOpen className="size-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-sm leading-snug font-semibold">
              {t('showing', { count: live.length })} {partial ? t('partial') + ' ' : null}
              {now === 0 ? null : (
                <span className="font-normal">{t('remasks', { time: clock((soonest ?? now) - now) })}</span>
              )}
            </p>
            <Button type="button" size="sm" variant="outline" onClick={hideAll} data-testid="hide-all">
              {t('hideNow')}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * The same countdown and "Hide now", for use INSIDE a modal: the page-level bar sits behind a modal's overlay, so a
 * dialog that shows revealed data carries its own way to hide it.
 */
export function InlineRevealStatus({ userId }: { userId: string }) {
  const t = useTranslations('adminOps.pii.banner');
  const { live, hide } = useReveals();
  const until = live.find(l => l.userId === userId)?.until ?? null;
  const now = useNow(until !== null);
  if (until === null) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs" data-testid="inline-reveal-status">
      <span className="text-muted-foreground">{now === 0 ? null : t('remasks', { time: clock(until - now) })}</span>
      <Button type="button" size="sm" variant="outline" onClick={() => hide(userId)} data-testid="inline-hide">
        {t('hideNow')}
      </Button>
    </div>
  );
}
