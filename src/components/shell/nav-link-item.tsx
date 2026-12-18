'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { isActive } from './nav-active';

/** Link that marks itself current (aria-current) by path prefix. */
export function NavLinkItem({
  href,
  match,
  exclude,
  children,
  variant,
  className,
}: {
  href: string;
  match?: string[];
  exclude?: string[];
  children: React.ReactNode;
  variant: 'top' | 'tab' | 'list';
  className?: string;
}) {
  const active = isActive(usePathname(), href, match, exclude);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'focus-visible:outline-ink focus-visible:outline-2 focus-visible:outline-offset-2',
        variant === 'top' &&
          'text-foreground/70 hover:bg-secondary hover:text-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors',
        variant === 'tab' &&
          'group/tab text-foreground/70 aria-[current=page]:text-foreground aria-[current=page]:[&>svg]:bg-primary aria-[current=page]:[&>svg]:text-primary-foreground flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors aria-[current=page]:font-bold [&>svg]:h-7 [&>svg]:w-12 [&>svg]:rounded-full [&>svg]:px-3 [&>svg]:py-1 [&>svg]:transition-colors',
        variant === 'list' &&
          'hover:bg-secondary aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary-soft-foreground flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold',
        className,
      )}
    >
      {children}
    </Link>
  );
}
