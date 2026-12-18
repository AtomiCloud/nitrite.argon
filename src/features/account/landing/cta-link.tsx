'use client';
import { PendingLink } from '@/components/shell/pending-link';
import { track } from '@/lib/analytics';

/**
 * The landing CTA: a full-page hop (to sign-in, or to /schedules), so it shows the brand loader from the press until the
 * next page takes over (`PendingLink`). Fires argon's "Main Page CTA" event (a no-op unless Fathom is configured).
 */
export function CtaLink({ href, children, ...rest }: React.ComponentProps<'a'> & { href: string }) {
  return (
    <PendingLink href={href} onClick={() => track('Main Page CTA')} loaderClassName="size-6" {...rest}>
      {children}
    </PendingLink>
  );
}
