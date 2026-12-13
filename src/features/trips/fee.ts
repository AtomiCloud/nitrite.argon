import type { FeeRes } from '@/lib/api/core/data-contracts';
import { roundToEvenCents } from '@/lib/api/rounding';

type FeeShape = Pick<FeeRes, 'percentage' | 'flatAmount' | 'cap'>;

/** Minimal shape of a next-intl translator for the `fees.display` namespace. */
type Translate = (
  key: 'none' | 'percentOnly' | 'flatOnly' | 'both' | 'capped',
  values?: Record<string, string>,
) => string;

/**
 * argon describeFee: "4% + S$2.00", omitting a zero component and falling
 * back to "No fee" when both are zero; a cap is appended ("… capped at
 * S$20.00") except on a zero fee. Takes already-bound formatters so it stays
 * pure; `t` is `useTranslations('fees.display')`.
 */
export function describeFee(
  fee: FeeShape,
  t: Translate,
  fmt: { money: (v: number) => string; number: (v: number, o?: Intl.NumberFormatOptions) => string },
): string {
  if (fee.percentage === 0 && fee.flatAmount === 0) return t('none');
  const rate = fmt.number(fee.percentage, { maximumFractionDigits: 2 });
  const flat = fmt.money(fee.flatAmount);
  const desc =
    fee.flatAmount === 0
      ? t('percentOnly', { rate })
      : fee.percentage === 0
        ? t('flatOnly', { flat })
        : t('both', { rate, flat });
  return fee.cap == null ? desc : t('capped', { desc, cap: fmt.money(fee.cap) });
}

/** Fee on `amount`, mirroring zinc's FeeCalculator (banker's rounding, capped, never above the amount). */
export function calcFee(fee: FeeShape, amount: number): number {
  return Math.min(roundToEvenCents(fee.flatAmount + (fee.percentage / 100) * amount), fee.cap ?? Infinity, amount);
}
