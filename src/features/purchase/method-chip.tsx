'use client';
import { cn } from '@/lib/utils';

/** Card / Wallet as a radio chip: a 20px radio, the label, and a second line saying what it means (Mobbin refs: Airbnb method sheet, Gojek payment picker). */
export function MethodChip({
  active,
  onPick,
  testId,
  icon,
  label,
  detail,
  warn = false,
  disabled = false,
}: {
  active: boolean;
  onPick: () => void;
  testId: string;
  icon: React.ReactNode;
  label: string;
  detail: React.ReactNode;
  /** the detail line is a problem (a short wallet) */
  warn?: boolean;
  /** cannot be picked (and is skipped by the arrow keys) */
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      disabled={disabled}
      tabIndex={active ? 0 : -1}
      onClick={onPick}
      data-testid={testId}
      className={cn(
        'focus-visible:outline-ink flex min-h-14 min-w-0 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
        active ? 'border-ink bg-sun text-sun-foreground shadow-pop-sm' : 'bg-card hover:bg-secondary',
        disabled && 'bg-muted text-muted-foreground hover:bg-muted cursor-not-allowed',
      )}
    >
      <span
        aria-hidden="true"
        data-testid={`${testId}-radio`}
        className="border-ink flex size-5 shrink-0 items-center justify-center rounded-full border-2 bg-white"
      >
        {active ? <span className="bg-ink size-2.5 rounded-full" /> : null}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-sm font-bold">
          {icon}
          {label}
        </span>
        <span
          className={cn('text-xs break-words', warn ? 'text-destructive font-semibold' : 'text-muted-foreground')}
          data-testid={`${testId}-detail`}
        >
          {detail}
        </span>
      </span>
    </button>
  );
}
