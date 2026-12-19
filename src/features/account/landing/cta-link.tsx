'use client';
import { useTranslations } from 'next-intl';
import { PendingLink } from '@/components/shell/pending-link';
import { track } from '@/lib/analytics';
import { cn } from '@/lib/utils';

/**
 * The landing CTA: a full-page hop (to sign-in, or to /schedules), so it shows its busy state ("Signing in…" or
 * "Loading…") from the press until the next page takes over (`PendingLink`). Fires argon's "Main Page CTA" event (a
 * no-op unless Fathom is configured).
 */
export function CtaLink({ href, children, className, ...rest }: React.ComponentProps<'a'> & { href: string }) {
  const tb = useTranslations('busy');
  return (
    <PendingLink
      href={href}
      loadingLabel={href.startsWith('/sign-in') ? tb('signingIn') : tb('loading')}
      onClick={() => track('Main Page CTA')}
      className={cn('gap-2', className)}
      {...rest}
    >
      {children}
    </PendingLink>
  );
}
