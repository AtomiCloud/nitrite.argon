'use client';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/hooks/use-format';
import type { FeeRes } from '@/lib/api/core/data-contracts';
import { describeFee, type DisplayTranslate } from './fee';

/** `describe(fee)` in the active locale ("4% + S$2.00", "No fee", "… capped at …"). */
export function useDescribeFee() {
  const td = useTranslations('fees.display');
  const f = useFormat();
  const t: DisplayTranslate = (k, v) => td(k, v);
  return (fee: Pick<FeeRes, 'percentage' | 'flatAmount' | 'cap'>) => describeFee(fee, t, f.locale);
}
