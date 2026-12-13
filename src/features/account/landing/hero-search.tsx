'use client';
import { ArrowDownUp, ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { track } from '@/lib/analytics';
import { brand } from '@/lib/brand';
import { signInAgain } from '../sign-in-again';
import { toZincDateString } from './dates';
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
  const router = useRouter();
  const [direction, setDirection] = useState<Direction>('WToJ');
  const [date, setDate] = useState(todayIso);
  const dateId = useId();
  const from = direction === 'WToJ' ? brand.stations.woodlands : brand.stations.jb;
  const to = direction === 'WToJ' ? brand.stations.jb : brand.stations.woodlands;

  function go(e: React.FormEvent) {
    e.preventDefault();
    track('Main Page CTA');
    // an empty or past date snaps to today, like /schedules itself
    const iso = date && date >= todayIso ? date : todayIso;
    const href = schedulesHref(toZincDateString(iso) ?? toZincDateString(todayIso)!, direction);
    if (signedIn) router.push(href);
    else signInAgain(href);
  }

  return (
    <form
      onSubmit={go}
      className="bg-card text-card-foreground flex flex-col gap-3 rounded-3xl p-3 shadow-xl ring-1 ring-black/5 sm:p-4"
      data-testid="hero-search"
    >
      <div className="bg-secondary/60 relative flex items-center gap-3 rounded-2xl p-2">
        <div className="grid flex-1 grid-cols-1 divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="px-3 py-2">
            <div className="text-muted-foreground text-xs font-medium">{t('from')}</div>
            <div className="font-semibold" data-testid="hero-from">
              {from}
            </div>
          </div>
          <div className="px-3 py-2 sm:pl-8">
            <div className="text-muted-foreground text-xs font-medium">{t('to')}</div>
            <div className="font-semibold" data-testid="hero-to">
              {to}
            </div>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="bg-card size-11 shrink-0 rounded-full sm:absolute sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2"
          aria-label={t('swap')}
          onClick={() => setDirection(d => (d === 'WToJ' ? 'JToW' : 'WToJ'))}
        >
          <ArrowDownUp className="sm:hidden" />
          <ArrowRight className="hidden sm:block" />
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-1.5 px-1">
          <Label htmlFor={dateId} className="text-muted-foreground text-xs font-medium">
            {tf('date')}
          </Label>
          <Input
            id={dateId}
            type="date"
            required
            min={todayIso}
            value={date}
            onChange={e => setDate(e.target.value)}
            className="h-12 text-base"
          />
        </div>
        <Button
          type="submit"
          size="lg"
          className="bg-catch text-catch-foreground hover:bg-catch/90 h-12 self-end px-6 text-base"
        >
          {tc('cta')}
          <ArrowRight />
        </Button>
      </div>
    </form>
  );
}
