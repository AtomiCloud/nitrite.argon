import type { LucideIcon } from 'lucide-react';
import { Mascot, type MascotMood } from '@/components/brand/mascot';
import { cn } from '@/lib/utils';

/**
 * Empty / nothing-here state with the mascot (Headspace, Discord, Airbnb
 * "empty trips" refs): art on the left, words + one action on the right; it
 * stacks on phones. `compact` drops the art for tight admin panels.
 *
 * `priority` loads the mascot at once. On a phone the mascot is larger than any
 * heading, so where the empty state is the first screen it is the page's largest
 * paint: loaded lazily it queues behind the scripts and shows up seconds later
 * on a slow connection (measured 4.5 s on Slow 4G). Set it only there: an empty
 * state further down must not compete with what the first screen needs.
 */
export function EmptyState({
  title,
  body,
  icon: Icon,
  action,
  secondaryAction,
  mood = 'sleepy',
  compact = false,
  priority = false,
  titleAs: Title = 'p',
  className,
}: {
  title: string;
  body?: string;
  /** shown instead of the mascot when `compact` */
  icon?: LucideIcon;
  /** the main way forward (a filled button) */
  action?: React.ReactNode;
  /** a quieter way out next to it (an outline button), e.g. "Clear search" when a search or filter is on */
  secondaryAction?: React.ReactNode;
  mood?: MascotMood;
  compact?: boolean;
  /** the empty state is the page's first screen: the mascot loads with the page, not after the scripts */
  priority?: boolean;
  /** Use 'h1' when the empty state is the whole page, so the page still has a heading. */
  titleAs?: 'p' | 'h1' | 'h2';
  className?: string;
}) {
  if (compact) {
    return (
      <div className={cn('bg-secondary/60 flex flex-col items-start gap-2 rounded-2xl p-6', className)}>
        {Icon ? <Icon className="text-muted-foreground size-5" aria-hidden="true" /> : null}
        <Title className="font-display font-bold">{title}</Title>
        {body ? (
          <p className="text-muted-foreground max-w-[19rem] text-[15px] text-pretty [overflow-wrap:anywhere] sm:max-w-sm">
            {body}
          </p>
        ) : null}
        {action || secondaryAction ? (
          <div className="flex flex-wrap gap-2">
            {action}
            {secondaryAction}
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <div
      className={cn(
        'bg-secondary/60 flex flex-col items-center gap-6 rounded-[1.75rem] px-6 py-8 text-center sm:flex-row sm:gap-10 sm:px-10 sm:text-left',
        className,
      )}
    >
      {/* 128px wide on phones (w-32), 160px from sm: `sizes` tells the browser which file that takes, so it must match */}
      <Mascot
        mood={mood}
        priority={priority}
        className="w-32 shrink-0 sm:w-40"
        sizes="(min-width: 640px) 160px, 128px"
      />
      <div className="flex max-w-full min-w-0 flex-col items-center gap-2.5 sm:items-start">
        <Title className="font-display text-xl font-extrabold tracking-tight text-balance [overflow-wrap:anywhere] md:text-2xl">
          {title}
        </Title>
        {body ? (
          <p className="text-muted-foreground max-w-[19rem] text-[15px] text-pretty [overflow-wrap:anywhere] sm:max-w-md">
            {body}
          </p>
        ) : null}
        {action || secondaryAction ? (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            {action}
            {secondaryAction}
          </div>
        ) : null}
      </div>
    </div>
  );
}
