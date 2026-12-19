import { LogoMark } from '@/components/brand/mascot';
import { brand } from '@/lib/brand';
import { cn } from '@/lib/utils';

// "SnatcherSeal" -> ["Snatcher", "Seal"]: the last word gets the accent colour.
const parts = brand.name.match(/^(.+?)([A-Z][a-z]+)$/)?.slice(1) ?? [brand.name, ''];

/** Seal-face mark (the owner's logo art) + wordmark in the display face. Name comes from src/lib/brand.ts. */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('group/logo inline-flex items-center gap-2', className)}>
      <LogoMark className="wiggle-hover w-9 shrink-0" />
      {compact ? (
        <span className="sr-only">{brand.name}</span>
      ) : (
        <span className="font-display text-[1.2rem] leading-none font-extrabold tracking-tight max-[359px]:text-base">
          {parts[0]}
          <span className="text-catch-deep dark:text-catch">{parts[1]}</span>
        </span>
      )}
    </span>
  );
}
