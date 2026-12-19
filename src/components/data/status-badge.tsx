import { cn } from '@/lib/utils';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

const TONES: Record<Tone, string> = {
  success: 'bg-success-soft text-success-soft-foreground',
  warning: 'bg-warning-soft text-warning-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
  info: 'bg-info-soft text-info-soft-foreground',
  neutral: 'bg-secondary text-muted-foreground',
  primary: 'bg-primary text-primary-foreground',
};

const DOTS: Record<Tone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
  info: 'bg-sky',
  neutral: 'bg-muted-foreground/60',
  primary: 'bg-primary-foreground',
};

/** Pill for statuses (booking, withdrawal, payment...). Map domain status → tone in the feature. */
export function StatusBadge({
  tone,
  children,
  className,
  dot = true,
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
  /** leading colour dot (off when the badge already has an icon) */
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        // at least 24px, lining up with 24px icons; a long status wraps inside the pill on a narrow phone instead of running
        // off it. The inset ring keeps the soft tones from melting into cream paper (Stripe ref)
        'inline-flex min-h-6 max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-tight font-bold ring-1 ring-current/20 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', DOTS[tone])} /> : null}
      {children}
    </span>
  );
}
