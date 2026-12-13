import 'server-only';
import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import { zincApi } from '@/lib/api/server';
import { callApi, type ApiResult } from '@/lib/api/problem';
import type { WithdrawalPrincipalRes } from '@/lib/api/core/data-contracts';
import { WITHDRAWAL_FETCH_LIMIT, WITHDRAWAL_FETCH_PAGE } from './withdrawal-list';
import { withdrawalFiltersFromUrl } from './withdrawal-export';

export async function loadWallets(token: string, search: string) {
  const t = await getTranslations();
  return callApi(() => zincApi(token).vWalletDetail('1', { UserId: search || undefined }), t('wallets.list.notFound'));
}
export async function loadWallet(token: string, id: string, userId?: string) {
  const t = await getTranslations();
  return callApi(() => zincApi(token).vWalletDetail2(id, '1', { userId }), t('wallets.detail.notFound'));
}
export async function loadFees(token: string) {
  const t = await getTranslations();
  const api = zincApi(token);
  const [deposit, withdrawal] = await Promise.all(
    ['Deposit', 'Withdrawal'].map(type =>
      callApi(() => api.vFeeDetail(type, '1.0'), t('wallets.deposit.feeLoadFailed')),
    ),
  );
  return { deposit: deposit.ok ? deposit.data : null, withdrawal: withdrawal.ok ? withdrawal.data : null };
}
// search/page are deliberately absent: only applied server filters key this cache.
export const loadWithdrawals = cache(
  async (token: string, query: string): Promise<ApiResult<WithdrawalPrincipalRes[]>> => {
    const t = await getTranslations();
    const filters = withdrawalFiltersFromUrl(new URL(`http://local/withdrawals?${query}`));
    const api = zincApi(token);
    const rows: WithdrawalPrincipalRes[] = [];
    for (let Skip = 0; Skip < WITHDRAWAL_FETCH_LIMIT; Skip += WITHDRAWAL_FETCH_PAGE) {
      const result = await callApi(
        () =>
          api.vWithdrawalDetail('1', {
            Id: filters.Id || undefined,
            UserId: filters.UserId || undefined,
            CompleterId: filters.CompleterId || undefined,
            Min: filters.Min ? parseFloat(filters.Min) : undefined,
            Max: filters.Max ? parseFloat(filters.Max) : undefined,
            Status: filters.Status || undefined,
            Before: filters.Before || undefined,
            After: filters.After || undefined,
            Limit: WITHDRAWAL_FETCH_PAGE,
            Skip,
          }),
        t('withdrawals.list.notFound'),
      );
      if (!result.ok) return result;
      rows.push(...result.data.slice(0, WITHDRAWAL_FETCH_LIMIT - rows.length));
      if (result.data.length < WITHDRAWAL_FETCH_PAGE) break;
    }
    return { ok: true, data: rows };
  },
);
export async function loadWithdrawal(token: string, id: string, userId?: string) {
  const t = await getTranslations();
  return callApi(() => zincApi(token).vWithdrawalDetail2(id, '1', { userId }), t('withdrawals.detail.notFound'));
}
export async function loadTransactions(token: string, filters: Record<string, string>) {
  const t = await getTranslations();
  return callApi(
    () =>
      zincApi(token).vTransactionDetail('1', {
        userId: filters.userId || undefined,
        Search: filters.search || undefined,
        After: filters.after || undefined,
        Before: filters.before || undefined,
        TransactionType: filters.transactionType || undefined,
      }),
    t('transactions.list.emptyState'),
  );
}
export async function loadTransaction(token: string, id: string, userId?: string) {
  const t = await getTranslations();
  return callApi(() => zincApi(token).vTransactionDetail2(id, '1', { userId }), t('transactions.detail.notFound'));
}
