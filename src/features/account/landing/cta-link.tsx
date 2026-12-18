'use client';
import { PendingLink } from '@/components/shell/pending-link';
import { track } from '@/lib/analytics';
import { cn } from '@/lib/utils';

/**
 * The landing CTA: a full-page hop (to sign-in, or to /schedules), so it shows the brand loader from the press until the
 * next page takes over (`PendingLink`). Fires argon's "Main Page CTA" event (a no-op unless Fathom is configured).
 */
export function CtaLink({ href, children, className, ...rest }: React.ComponentProps<'a'> & { href: string }) {
  return (
    <PendingLink
      href={href}
      onClick={() => track('Main Page CTA')}
      loaderClassName="size-6"
      className={cn('gap-2', className)}
      {...rest}
    >
      {children}
    </PendingLink>
  );
}
