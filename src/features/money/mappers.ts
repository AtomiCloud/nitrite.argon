import type { ApiResult } from '@/lib/api/problem';
import type {
  CreatePaymentRes,
  CreateWithdrawalReq as WireCreateWithdrawalReq,
  FeeRes as WireFee,
  RefundablePoolRes as WirePool,
  TransactionPrincipalRes as WireTransactionPrincipal,
  TransactionRes as WireTransaction,
  UserPrincipalRes as WireUser,
  WalletPrincipalRes as WireWalletPrincipal,
  WalletRes as WireWallet,
  WithdrawalPrincipalRes as WireWithdrawalPrincipal,
  WithdrawalRefundRes as WireRefund,
  WithdrawalRes as WireWithdrawal,
  WithdrawalSettingsRes as WireSettings,
} from '@/lib/api/core/data-contracts';
import type {
  CreateWithdrawalReq,
  DepositIntent,
  FeeRes,
  MoneyUser,
  RefundablePoolRes,
  TransactionPrincipalRes,
  TransactionRes,
  WalletPrincipalRes,
  WalletRes,
  WithdrawalPrincipalRes,
  WithdrawalRefundRes,
  WithdrawalRes,
  WithdrawalSettingsRes,
} from './model';

/** Explicit field-by-field mappers: generated transport shapes in, feature-owned models out. */

export function toFee(r: WireFee): FeeRes {
  return { percentage: r.percentage, flatAmount: r.flatAmount, cap: r.cap };
}

export function toRefundablePool(r: WirePool): RefundablePoolRes {
  return { pool: r.pool, windowDays: r.windowDays };
}

export function toWithdrawalSettings(r: WireSettings): WithdrawalSettingsRes {
  return { cardRefundEnabled: r.cardRefundEnabled, payNowMode: r.payNowMode, sweepEnabled: r.sweepEnabled };
}

export function toMoneyUser(r: WireUser): MoneyUser {
  return { id: r.id, username: r.username };
}

export function toWalletPrincipal(r: WireWalletPrincipal): WalletPrincipalRes {
  return {
    id: r.id,
    userId: r.userId,
    usable: r.usable,
    withdrawReserve: r.withdrawReserve,
    bookingReserve: r.bookingReserve,
  };
}

export function toWallet(r: WireWallet): WalletRes {
  return { principal: toWalletPrincipal(r.principal), user: toMoneyUser(r.user) };
}

export function toTransactionPrincipal(r: WireTransactionPrincipal): TransactionPrincipalRes {
  return {
    id: r.id,
    createdAt: r.createdAt,
    name: r.name,
    description: r.description,
    transactionType: r.transactionType,
    amount: r.amount,
    from: r.from,
    to: r.to,
  };
}

export function toTransaction(r: WireTransaction): TransactionRes {
  return { principal: toTransactionPrincipal(r.principal), wallet: toWalletPrincipal(r.wallet) };
}

export function toWithdrawalPrincipal(r: WireWithdrawalPrincipal): WithdrawalPrincipalRes {
  return {
    id: r.id,
    createAt: r.createAt,
    status: { status: r.status.status },
    record: { amount: r.record.amount, payNowNumber: r.record.payNowNumber, method: r.record.method },
    complete: { completedAt: r.complete.completedAt, note: r.complete.note, receipt: r.complete.receipt },
    payout: r.payout
      ? {
          confirmationNumber: r.payout.confirmationNumber,
          fee: r.payout.fee,
          reconcileAttempts: r.payout.reconcileAttempts,
        }
      : r.payout,
  };
}

export function toWithdrawalRefund(r: WireRefund): WithdrawalRefundRes {
  return {
    paymentIntentId: r.paymentIntentId,
    airwallexRefundId: r.airwallexRefundId,
    amount: r.amount,
    status: r.status,
    createdAt: r.createdAt,
    settledAt: r.settledAt,
    lastError: r.lastError,
    acquirerReferenceNumber: r.acquirerReferenceNumber,
    gatewayStatus: r.gatewayStatus,
    gatewayCheckedAt: r.gatewayCheckedAt,
  };
}

export function toWithdrawal(r: WireWithdrawal): WithdrawalRes {
  return {
    principal: toWithdrawalPrincipal(r.principal),
    user: toMoneyUser(r.user),
    completer: toMoneyUser(r.completer),
    // Responses predating card refunds (zinc PR #36) carry no list.
    refunds: (r.refunds ?? []).map(toWithdrawalRefund),
  };
}

export function toDepositIntent(r: CreatePaymentRes): DepositIntent {
  return { externalReference: r.externalReference, secret: r.secret };
}

/** Owned request -> generated request. */
export function toWireCreateWithdrawal(req: CreateWithdrawalReq): WireCreateWithdrawalReq {
  return { amount: req.amount, payNowNumber: req.payNowNumber, method: req.method };
}

/** Map the success payload of an adapter call; failures pass through untouched. */
export async function mapped<A, B>(result: Promise<ApiResult<A>>, map: (a: A) => B): Promise<ApiResult<B>> {
  const r = await result;
  return r.ok ? { ok: true, data: map(r.data) } : r;
}

/**
 * Which way a transaction moves the customer's usable balance (Mobbin ref: Revolut). Money INTO the usable bucket is a
 * credit, money OUT of it a debit; a move between two other buckets (a reserve to the outside) leaves it alone.
 */
export type AmountDirection = 'credit' | 'debit' | 'none';

export function amountDirection(from: string | null | undefined, to: string | null | undefined): AmountDirection {
  if (to === 'Usable' && from !== 'Usable') return 'credit';
  if (from === 'Usable' && to !== 'Usable') return 'debit';
  return 'none';
}

/** The buckets zinc names on a transaction that have a plain-words label (`money.buckets.<name>`). */
export const BUCKETS = ['Usable', 'BookingReserve', 'WithdrawReserve', 'Card'] as const;
export type Bucket = (typeof BUCKETS)[number];

export function isBucket(v: string | null | undefined): v is Bucket {
  return v != null && (BUCKETS as readonly string[]).includes(v);
}
