import 'server-only';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import type {
  FeeRes,
  TransactionPrincipalRes,
  TransactionRes,
  WalletPrincipalRes,
  WalletRes,
  WithdrawalPrincipalRes,
  WithdrawalRes,
} from './model';

/** Server-side money reads. Filters are plain feature values; zinc's query casing stays in the adapter. */
export interface WithdrawalQuery {
  id?: string;
  userId?: string;
  completerId?: string;
  min?: number;
  max?: number;
  status?: string;
  before?: string;
  after?: string;
  limit: number;
  skip: number;
}

export interface TransactionQuery {
  userId?: string;
  search?: string;
  after?: string;
  before?: string;
  transactionType?: string;
}

export interface MoneyGateway {
  wallets(search: string): Promise<ApiResult<WalletPrincipalRes[]>>;
  wallet(id: string, userId?: string): Promise<ApiResult<WalletRes>>;
  fee(type: 'Deposit' | 'Withdrawal'): Promise<ApiResult<FeeRes>>;
  withdrawals(q: WithdrawalQuery): Promise<ApiResult<WithdrawalPrincipalRes[]>>;
  withdrawal(id: string, userId?: string): Promise<ApiResult<WithdrawalRes>>;
  transactions(q: TransactionQuery): Promise<ApiResult<TransactionPrincipalRes[]>>;
  transaction(id: string, userId?: string): Promise<ApiResult<TransactionRes>>;
}

export interface MoneyMessages {
  walletsNotFound: string;
  walletNotFound: string;
  feeLoadFailed: string;
  withdrawalsNotFound: string;
  withdrawalNotFound: string;
  transactionsNotFound: string;
  transactionNotFound: string;
}

export function zincMoneyGatewayFor(api: Api<unknown>, m: MoneyMessages): MoneyGateway {
  return {
    wallets: search => callApi(() => api.vWalletDetail('1', { UserId: search || undefined }), m.walletsNotFound),
    wallet: (id, userId) => callApi(() => api.vWalletDetail2(id, '1', { userId }), m.walletNotFound),
    fee: type => callApi(() => api.vFeeDetail(type, '1.0'), m.feeLoadFailed),
    withdrawals: q =>
      callApi(
        () =>
          api.vWithdrawalDetail('1', {
            Id: q.id,
            UserId: q.userId,
            CompleterId: q.completerId,
            Min: q.min,
            Max: q.max,
            Status: q.status,
            Before: q.before,
            After: q.after,
            Limit: q.limit,
            Skip: q.skip,
          }),
        m.withdrawalsNotFound,
      ),
    withdrawal: (id, userId) => callApi(() => api.vWithdrawalDetail2(id, '1', { userId }), m.withdrawalNotFound),
    transactions: q =>
      callApi(
        () =>
          api.vTransactionDetail('1', {
            userId: q.userId,
            Search: q.search,
            After: q.after,
            Before: q.before,
            TransactionType: q.transactionType,
          }),
        m.transactionsNotFound,
      ),
    transaction: (id, userId) => callApi(() => api.vTransactionDetail2(id, '1', { userId }), m.transactionNotFound),
  };
}

export function zincMoneyGateway(token: string, m: MoneyMessages): MoneyGateway {
  return zincMoneyGatewayFor(zincApi(token), m);
}
