import type { LucideIcon } from 'lucide-react';
import { Mascot, type MascotMood } from '@/components/brand/mascot';
import { cn } from '@/lib/utils';

/**
 * Empty / nothing-here state with the mascot (Headspace, Discord, Airbnb
 * "empty trips" refs): art on the left, words + one action on the right; it
 * stacks on phones. `compact` drops the art for tight admin panels.
 */
export function EmptyState({
  title,
  body,
  icon: Icon,
  action,
  mood = 'sleepy',
  compact = false,
  titleAs: Title = 'p',
  className,
}: {
  title: string;
  body?: string;
  /** shown instead of the mascot when `compact` */
  icon?: LucideIcon;
  action?: React.ReactNode;
  mood?: MascotMood;
  compact?: boolean;
  /** Use 'h1' when the empty state is the whole page, so the page still has a heading. */
  titleAs?: 'p' | 'h1' | 'h2';
  className?: string;
}) {
  if (compact) {
    return (
      <div className={cn('bg-secondary/60 flex flex-col items-start gap-2 rounded-2xl p-6', className)}>
        {Icon ? <Icon className="text-muted-foreground size-5" aria-hidden="true" /> : null}
        <Title className="font-display font-bold">{title}</Title>
        {body ? <p className="text-muted-foreground max-w-sm text-sm">{body}</p> : null}
        {action}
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
      <Mascot mood={mood} className="w-32 shrink-0 sm:w-40" sizes="160px" />
      <div className="flex flex-col items-center gap-2.5 sm:items-start">
        <Title className="font-display text-xl font-extrabold tracking-tight text-balance md:text-2xl">{title}</Title>
        {body ? <p className="text-muted-foreground max-w-md text-[15px] text-pretty">{body}</p> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  );
}
