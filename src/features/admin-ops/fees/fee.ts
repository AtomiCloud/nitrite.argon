import { roundToEvenCents } from '@/lib/api/rounding';
import type { FeeRes } from '@/lib/api/core/data-contracts';
import { formatMoney, formatNumber } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';

/** The platform fee types zinc exposes on GET /api/v1.0/Fee/{type}. */
export const FEE_TYPES = ['Withdrawal', 'Deposit', 'Termination'] as const;
export type FeeType = (typeof FEE_TYPES)[number];

type FeeShape = Pick<FeeRes, 'percentage' | 'flatAmount' | 'cap'>;

/**
 * The fee charged on `amount`: flat + percentage, banker's-rounded to cents,
 * clamped at the cap (null = uncapped) and at the amount itself. Mirrors
 * zinc's FeeCalculator.
 */
export function calcFee(fee: FeeShape, amount: number): number {
  return Math.min(roundToEvenCents(fee.flatAmount + (fee.percentage / 100) * amount), fee.cap ?? Infinity, amount);
}

/** Minimal next-intl `t` shape needed by {@link describeFee} (keys under `fees.display`). */
export type DisplayTranslate = (
  key: 'none' | 'percentOnly' | 'flatOnly' | 'both' | 'capped',
  values?: Record<string, string>,
) => string;

/** "4% + S$2.00", zero parts omitted, "No fee" when both are 0, "… capped at S$x". */
export function describeFee(fee: FeeShape, t: DisplayTranslate, lang: SupportedLocale): string {
  const rate = formatNumber(fee.percentage, lang, { maximumFractionDigits: 2 });
  const flat = formatMoney(fee.flatAmount, lang);
  if (fee.percentage === 0 && fee.flatAmount === 0) return t('none');
  const desc =
    fee.flatAmount === 0
      ? t('percentOnly', { rate })
      : fee.percentage === 0
        ? t('flatOnly', { flat })
        : t('both', { rate, flat });
  if (fee.cap == null) return desc;
  return t('capped', { desc, cap: formatMoney(fee.cap, lang) });
}

/** True when the fee is disabled (0% and S$0). */
export function isZeroFee(fee: Pick<FeeRes, 'percentage' | 'flatAmount'> | null): boolean {
  return fee != null && fee.percentage === 0 && fee.flatAmount === 0;
}
