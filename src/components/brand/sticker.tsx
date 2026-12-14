import { cn } from '@/lib/utils';

const TONES = {
  sun: 'bg-sun text-sun-foreground',
  catch: 'bg-catch text-catch-foreground',
  sea: 'bg-primary text-primary-foreground',
  card: 'bg-card text-card-foreground',
} as const;

/**
 * Tilted label with an ink outline and a hard offset shadow, like a sticker
 * slapped on a ticket (MANA / Town refs). Decorative copy only.
 */
export function Sticker({
  children,
  tone = 'sun',
  tilt = -6,
  float = false,
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONES;
  /** degrees */
  tilt?: number;
  float?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'border-ink shadow-pop-sm font-display inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-sm font-bold whitespace-nowrap',
        TONES[tone],
        float && 'sticker-float',
        className,
      )}
      style={{ '--tilt': `${tilt}deg`, transform: `rotate(${tilt}deg)` } as React.CSSProperties}
    >
      {children}
    </span>
  );
}

/** Small pulsing dot for "live" states (watching KTMB, live prices). */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('live-dot relative inline-block size-2 rounded-full bg-current', className)}
    />
  );
}
