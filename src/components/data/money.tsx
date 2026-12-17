import { useLocale } from 'next-intl';
import { cn } from '@/lib/utils';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { moneyParts, type MoneyTone } from './money-format';

/**
 * One way to print an amount in every table (Stripe, Mercury): tabular figures so decimals line up, a real minus
 * (U+2212) for losses, and a tone that carries the meaning. The text colours are the soft "ink" pair
 * (`*-soft-foreground`), which keep AA contrast on cream and on dark; the brighter `success` is only 4:1 on white.
 * Right-align the cell yourself (`align="right"` on a DataTable column, or `RowCell align="end"`).
 */
export function Money({
  value,
  signed = false,
  tone = 'loss',
  currency,
  className,
}: {
  value: number;
  /** show "+" on gains */
  signed?: boolean;
  /** `loss`: only losses are red (default). `delta`: gains are green too. `none`: plain ink. */
  tone?: MoneyTone;
  /** ISO code, SGD when omitted */
  currency?: string;
  className?: string;
}) {
  const locale = useLocale() as SupportedLocale;
  const { text, tone: colour } = moneyParts(value, locale, { signed, tone, currency });
  return (
    <span
      data-tone={colour ?? undefined}
      className={cn(
        'tabular whitespace-nowrap',
        colour === 'destructive' && 'text-danger-soft-foreground',
        colour === 'success' && 'text-success-soft-foreground',
        className,
      )}
    >
      {text}
    </span>
  );
}
