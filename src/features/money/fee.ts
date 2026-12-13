import type { FeeRes } from '@/lib/api/core/data-contracts';
import { roundToEvenCents } from '@/lib/api/rounding';
import { formatMoney, formatNumber } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import type { Translate } from './schema';

export function calcFee(fee: Pick<FeeRes, 'percentage' | 'flatAmount' | 'cap'>, amount: number): number {
  return Math.min(roundToEvenCents(fee.flatAmount + (fee.percentage / 100) * amount), fee.cap ?? Infinity, amount);
}
export function isZeroFee(fee: Pick<FeeRes, 'percentage' | 'flatAmount'> | null): boolean {
  return fee != null && fee.percentage === 0 && fee.flatAmount === 0;
}
export function describeFee(fee: FeeRes, t: Translate, locale: SupportedLocale): string {
  const rate = formatNumber(fee.percentage, locale, { maximumFractionDigits: 2 });
  const flat = formatMoney(fee.flatAmount, locale);
  if (isZeroFee(fee)) return t('fees.display.none');
  const desc =
    fee.flatAmount === 0
      ? t('fees.display.percentOnly', { rate })
      : fee.percentage === 0
        ? t('fees.display.flatOnly', { flat })
        : t('fees.display.both', { rate, flat });
  return fee.cap == null ? desc : t('fees.display.capped', { desc, cap: formatMoney(fee.cap, locale) });
}
