import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { DiscountPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import { toApiQuery, type DiscountFilters } from './logic';

/** Port of argon routes/discounts/+page.ts: list discounts with the URL filters. */
export async function loadDiscounts(
  accessToken: string,
  filters: DiscountFilters,
): Promise<ApiResult<DiscountPrincipalRes[]>> {
  const t = await getTranslations('errors.load');
  return callApi(() => zincApi(accessToken).vDiscountDetail('1', toApiQuery(filters)), t('discounts'));
}
