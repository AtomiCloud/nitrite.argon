'use client';
import { ArrowLeftRight, ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { track } from '@/lib/analytics';
import { brand } from '@/lib/brand';
import { startNavProgress } from '@/lib/loading';
import { parseIsoDay } from '@/lib/time/date-picker';
import { singaporeToday, toZincDate } from '@/lib/time/singapore';
import { signInAgain } from '../sign-in-again';
import { schedulesHref, type Direction } from '@/features/schedules/query';

/**
 * Landing hero search (Mobbin refs: OpenTable / TravelPerk hero search): route
 * with swap + date → /schedules. Signed-out visitors go through sign-in first
 * and land on the same search afterwards.
 */
export function HeroSearch({ todayIso, signedIn }: { todayIso: string; signedIn: boolean }) {
  const t = useTranslations('flow');
  const tf = useTranslations('fields');
  const tc = useTranslations('landing.hero');
  const tb = useTranslations('busy');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // signed out: a full-page hop to sign-in, so the button stays busy until the page unloads
  const [leaving, setLeaving] = useState(false);
  const [direction, setDirection] = useState<Direction>('WToJ');
  const today = useMemo(() => parseIsoDay(todayIso) ?? singaporeToday(), [todayIso]);
  const [date, setDate] = useState(today);
  const dateId = useId();
  const from = direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb;
  const to = direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands;

  function go(e: React.FormEvent) {
    e.preventDefault();
    if (pending || leaving) return;
    track('Main Page CTA');
    const href = schedulesHref(toZincDate(date), direction);
    startNavProgress();
    if (signedIn) {
      startTransition(() => router.push(href));
    } else {
      setLeaving(true);
      signInAgain(href);
    }
  }

  return (
    <form
      onSubmit={go}
      className="bg-card text-card-foreground border-ink shadow-pop-lg relative flex flex-col rounded-[1.5rem] border-2"
      data-testid="hero-search"
    >
      {/* Route names reserve two phone lines so wider fallback fonts cannot change the ticket height. The 48px
          swap owns its own column, and long names wrap inside their column in either direction. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-1 p-3 sm:gap-x-3 sm:p-4 max-sm:[@media(max-height:760px)]:p-2">
        <div className="py-1.5 pr-1 pl-2 sm:px-3">
          <div className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase">{t('from')}</div>
          <div
            className="font-display text-[0.9375rem] font-extrabold break-words max-sm:min-h-[3em] min-[375px]:text-base sm:text-2xl"
            data-testid="hero-from"
          >
            {from}
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="bg-sun text-sun-foreground border-ink size-12 shrink-0 rounded-full shadow-[0_2px_0_0_var(--shadow-ink)] transition-transform hover:rotate-180"
          aria-label={t('swap')}
          onClick={() => setDirection(d => (d === 'WToJ' ? 'JToW' : 'WToJ'))}
        >
          <ArrowLeftRight />
        </Button>
        <div className="py-1.5 pr-2 pl-1 sm:px-3">
          <div className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase">{t('to')}</div>
          <div
            className="font-display text-[0.9375rem] font-extrabold break-words max-sm:min-h-[3em] min-[375px]:text-base sm:text-2xl"
            data-testid="hero-to"
          >
            {to}
          </div>
        </div>
      </div>

      {/* perforation: dashed tear line with notches on both edges */}
      <div aria-hidden="true" className="relative h-0">
        <span className="bg-background border-ink absolute -top-3 -left-[14px] size-6 rounded-full border-2 [clip-path:inset(0_0_0_50%)]" />
        <span className="bg-background border-ink absolute -top-3 -right-[14px] size-6 rounded-full border-2 [clip-path:inset(0_50%_0_0)]" />
        <span className="border-border absolute inset-x-5 top-0 border-t-2 border-dashed" />
      </div>

      {/* date + action half */}
      <div className="grid gap-3 p-3 sm:grid-cols-[1fr_auto] sm:p-4 max-sm:[@media(max-height:760px)]:p-2">
        <div className="flex flex-col gap-1.5 px-1">
          <Label
            id={`${dateId}-label`}
            htmlFor={dateId}
            className="text-muted-foreground text-[11px] font-bold tracking-[0.14em] uppercase"
          >
            {tf('date')}
          </Label>
          <DatePicker
            id={dateId}
            labelId={`${dateId}-label`}
            size="lg"
            value={date}
            min={today}
            today={today}
            placeholder={tf('date')}
            onChange={picked => picked && setDate(picked)}
          />
        </div>
        <Button
          type="submit"
          variant="catch"
          size="lg"
          className="h-12 self-end px-6 text-base"
          loading={pending || leaving}
          // signed out it hops to sign-in; signed in it opens the results
          loadingLabel={leaving ? tb('signingIn') : tb('searching')}
        >
          {tc('cta')}
          <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
        </Button>
      </div>
    </form>
  );
}
