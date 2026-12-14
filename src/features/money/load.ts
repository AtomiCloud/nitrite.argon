import 'server-only';
import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import type { ApiResult } from '@/lib/api/problem';
import { zincMoneyGateway, type MoneyGateway } from './gateway';
import type { WithdrawalPrincipalRes } from './model';
import { WITHDRAWAL_FETCH_LIMIT, WITHDRAWAL_FETCH_PAGE } from './withdrawal-list';
import { withdrawalFiltersFromUrl } from './withdrawal-export';

async function gatewayFor(token: string, injected?: MoneyGateway): Promise<MoneyGateway> {
  if (injected) return injected;
  const t = await getTranslations();
  return zincMoneyGateway(token, {
    walletsNotFound: t('wallets.list.notFound'),
    walletNotFound: t('wallets.detail.notFound'),
    feeLoadFailed: t('wallets.deposit.feeLoadFailed'),
    withdrawalsNotFound: t('withdrawals.list.notFound'),
    withdrawalNotFound: t('withdrawals.detail.notFound'),
    transactionsNotFound: t('transactions.list.emptyState'),
    transactionNotFound: t('transactions.detail.notFound'),
  });
}

export async function loadWallets(token: string, search: string, injected?: MoneyGateway) {
  return (await gatewayFor(token, injected)).wallets(search);
}
export async function loadWallet(token: string, id: string, userId?: string, injected?: MoneyGateway) {
  return (await gatewayFor(token, injected)).wallet(id, userId);
}
export async function loadFees(token: string, injected?: MoneyGateway) {
  const gateway = await gatewayFor(token, injected);
  const [deposit, withdrawal] = await Promise.all([gateway.fee('Deposit'), gateway.fee('Withdrawal')]);
  return { deposit: deposit.ok ? deposit.data : null, withdrawal: withdrawal.ok ? withdrawal.data : null };
}

/** Every applied filter, chunked 100 rows at a time and bounded; one failure fails the whole ledger. */
export async function loadWithdrawalsFrom(
  gateway: MoneyGateway,
  query: string,
): Promise<ApiResult<WithdrawalPrincipalRes[]>> {
  const filters = withdrawalFiltersFromUrl(new URL(`http://local/withdrawals?${query}`));
  const rows: WithdrawalPrincipalRes[] = [];
  for (let skip = 0; skip < WITHDRAWAL_FETCH_LIMIT; skip += WITHDRAWAL_FETCH_PAGE) {
    const result = await gateway.withdrawals({
      id: filters.Id || undefined,
      userId: filters.UserId || undefined,
      completerId: filters.CompleterId || undefined,
      min: filters.Min ? parseFloat(filters.Min) : undefined,
      max: filters.Max ? parseFloat(filters.Max) : undefined,
      status: filters.Status || undefined,
      before: filters.Before || undefined,
      after: filters.After || undefined,
      limit: WITHDRAWAL_FETCH_PAGE,
      skip,
    });
    if (!result.ok) return result;
    rows.push(...result.data.slice(0, WITHDRAWAL_FETCH_LIMIT - rows.length));
    if (result.data.length < WITHDRAWAL_FETCH_PAGE) break;
  }
  return { ok: true, data: rows };
}

// search/page are deliberately absent: only applied server filters key this cache.
export const loadWithdrawals = cache(
  async (token: string, query: string): Promise<ApiResult<WithdrawalPrincipalRes[]>> => {
    return loadWithdrawalsFrom(await gatewayFor(token), query);
  },
);
export async function loadWithdrawal(token: string, id: string, userId?: string, injected?: MoneyGateway) {
  return (await gatewayFor(token, injected)).withdrawal(id, userId);
}
export async function loadTransactions(token: string, filters: Record<string, string>, injected?: MoneyGateway) {
  return (await gatewayFor(token, injected)).transactions({
    userId: filters.userId || undefined,
    search: filters.search || undefined,
    after: filters.after || undefined,
    before: filters.before || undefined,
    transactionType: filters.transactionType || undefined,
  });
}
export async function loadTransaction(token: string, id: string, userId?: string, injected?: MoneyGateway) {
  return (await gatewayFor(token, injected)).transaction(id, userId);
}
