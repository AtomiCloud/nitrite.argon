import 'server-only';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import { zincApi } from '@/lib/api/server';
import {
  mapped,
  toFee,
  toTransaction,
  toTransactionPrincipal,
  toWallet,
  toWalletPrincipal,
  toWithdrawal,
  toWithdrawalPrincipal,
} from './mappers';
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
    wallets: search =>
      mapped(
        callApi(() => api.vWalletDetail('1', { UserId: search || undefined }), m.walletsNotFound),
        rows => rows.map(toWalletPrincipal),
      ),
    wallet: (id, userId) =>
      mapped(
        callApi(() => api.vWalletDetail2(id, '1', { userId }), m.walletNotFound),
        toWallet,
      ),
    fee: type =>
      mapped(
        callApi(() => api.vFeeDetail(type, '1.0'), m.feeLoadFailed),
        toFee,
      ),
    withdrawals: q =>
      mapped(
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
        rows => rows.map(toWithdrawalPrincipal),
      ),
    withdrawal: (id, userId) =>
      mapped(
        callApi(() => api.vWithdrawalDetail2(id, '1', { userId }), m.withdrawalNotFound),
        toWithdrawal,
      ),
    transactions: q =>
      mapped(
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
        rows => rows.map(toTransactionPrincipal),
      ),
    transaction: (id, userId) =>
      mapped(
        callApi(() => api.vTransactionDetail2(id, '1', { userId }), m.transactionNotFound),
        toTransaction,
      ),
  };
}

export function zincMoneyGateway(token: string, m: MoneyMessages): MoneyGateway {
  return zincMoneyGatewayFor(zincApi(token), m);
}
