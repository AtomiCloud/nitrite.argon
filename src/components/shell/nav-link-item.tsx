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
        'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none',
        variant === 'top' &&
          'text-muted-foreground hover:bg-accent hover:text-foreground aria-[current=page]:bg-secondary aria-[current=page]:text-foreground inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-colors',
        variant === 'tab' &&
          'text-muted-foreground aria-[current=page]:text-primary flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors',
        variant === 'list' &&
          'hover:bg-accent aria-[current=page]:bg-secondary flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium',
        className,
      )}
    >
      {children}
    </Link>
  );
}
