import { formatMoney } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';

/** U+2212, a real minus: the same width as "+" and it never wraps away from the digits like a hyphen can. */
export const MINUS = '−';

export type MoneyTone = 'delta' | 'loss' | 'none';

export interface MoneyParts {
  /** "$50.00", "+$50.00" or "−$12.00" */
  text: string;
  /** what the amount means once rounded to cents: a gain, a loss, or nothing (zero) */
  sign: 'gain' | 'loss' | 'zero';
  /** the colour token to use, or null for ink */
  tone: 'success' | 'destructive' | null;
}

/**
 * A money amount as a signed string plus its tone. The string uses a true minus (U+2212), never a hyphen.
 * `signed` adds a "+" to gains. `tone`:
 *  - `loss` (default): only losses are coloured (costs, balances, fees).
 *  - `delta`: gains are green and losses red (profit, net, a change).
 *  - `none`: plain ink.
 * A value that rounds to zero cents is zero: no sign, no colour ("−$0.00" never shows).
 */
export function moneyParts(
  value: number,
  locale: SupportedLocale,
  options: { signed?: boolean; tone?: MoneyTone; currency?: string } = {},
): MoneyParts {
  const { signed = false, tone = 'loss', currency } = options;
  const cents = Math.round(value * 100);
  const sign = cents === 0 ? 'zero' : cents < 0 ? 'loss' : 'gain';
  const body = formatMoney(Math.abs(cents) / 100, locale, currency ? { currency } : {});
  const prefix = sign === 'loss' ? MINUS : sign === 'gain' && signed ? '+' : '';
  const coloured =
    tone === 'none' || sign === 'zero' ? null : sign === 'loss' ? 'destructive' : tone === 'delta' ? 'success' : null;
  return { text: `${prefix}${body}`, sign, tone: coloured };
}

/** The same string for places that only take text (a `t()` argument, a title). */
export function formatSignedMoney(
  value: number,
  locale: SupportedLocale,
  options: { signed?: boolean; currency?: string } = {},
): string {
  return moneyParts(value, locale, { ...options, tone: 'none' }).text;
}
