'use client';
import { track } from '@/lib/analytics';

/** Anchor that fires argon's "Main Page CTA" event (a no-op unless Fathom is configured). */
export function CtaLink({ href, children, ...rest }: React.ComponentProps<'a'> & { href: string }) {
  return (
    <a href={href} onClick={() => track('Main Page CTA')} {...rest}>
      {children}
    </a>
  );
}
