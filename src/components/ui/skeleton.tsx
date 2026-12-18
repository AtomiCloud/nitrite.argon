import { cn } from '@/lib/utils';

/** A brand-tinted placeholder. The pulse is motion, so it is off under `prefers-reduced-motion`. */
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="skeleton" className={cn('bg-accent rounded-md motion-safe:animate-pulse', className)} {...props} />
  );
}

export { Skeleton };
