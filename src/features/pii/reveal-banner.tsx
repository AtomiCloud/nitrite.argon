'use client';
import { LockOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { clock } from './logic';
import { useReveals } from './reveal-provider';

/**
 * While any personal data is revealed, a small status bar says so and counts down to the re-mask, with a way to
 * hide it now. It sits above the phone tab bar and never covers the page's own buttons.
 */
export function RevealBanner() {
  const t = useTranslations('adminOps.pii.banner');
  const { live, hideAll } = useReveals();
  const soonest = live[0]?.until ?? null;
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (soonest === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [soonest]);

  if (live.length === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="reveal-banner"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-40 flex justify-center px-4 lg:bottom-4"
    >
      <div className="bg-sun text-sun-foreground border-ink shadow-pop pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-2xl border-2 py-2 ps-4 pe-2">
        <LockOpen className="size-4 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm leading-snug font-semibold">
          {t('showing', { count: live.length })}{' '}
          {now === 0 ? null : (
            <span className="font-normal">{t('remasks', { time: clock((soonest ?? now) - now) })}</span>
          )}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={hideAll} data-testid="hide-all">
          {t('hideNow')}
        </Button>
      </div>
    </div>
  );
}
