import { brand } from '@/lib/brand';
import { cn } from '@/lib/utils';

/** Wordmark + seal mark. Name comes from src/lib/brand.ts. */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="seal-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--primary)" />
            <stop offset="1" stopColor="oklch(0.6 0.12 220)" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill="url(#seal-g)" />
        {/* a seal's head peeking over a rail */}
        <path d="M9 19c0-4.4 3.1-8 7-8s7 3.6 7 8" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="13.6" cy="15.6" r="1.3" fill="white" />
        <circle cx="18.4" cy="15.6" r="1.3" fill="white" />
        <path d="M7 23h18" stroke="var(--catch)" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      {compact ? <span className="sr-only">{brand.name}</span> : <span className="text-lg">{brand.name}</span>}
    </span>
  );
}
