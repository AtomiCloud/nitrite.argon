/**
 * Feature-owned money models. Plain TypeScript: nothing here (or anywhere outside the adapters
 * gateway.ts / api.ts / mappers.ts) knows the generated zinc contracts. A contract change is
 * absorbed by the mappers; these shapes carry only what the feature reads, plus ids.
 */

export interface FeeRes {
  percentage: number;
  flatAmount: number;
  cap?: number | null;
}

export interface RefundablePoolRes {
  pool: number;
  windowDays: number;
}

export interface WithdrawalSettingsRes {
  cardRefundEnabled: boolean;
  /** "Enabled" | "Disabled" | "FallbackOnly" */
  payNowMode: string;
  sweepEnabled: boolean;
}

/** Who a wallet / withdrawal belongs to or was completed by. */
export interface MoneyUser {
  id?: string | null;
  username?: string | null;
}

export interface WalletPrincipalRes {
  id: string;
  userId?: string | null;
  usable: number;
  withdrawReserve: number;
  bookingReserve: number;
}

export interface WalletRes {
  principal: WalletPrincipalRes;
  user: MoneyUser;
}

export interface TransactionPrincipalRes {
  id: string;
  createdAt: string;
  name?: string | null;
  description?: string | null;
  transactionType?: string | null;
  amount: number;
  from?: string | null;
  to?: string | null;
}

export interface TransactionRes {
  principal: TransactionPrincipalRes;
  wallet: WalletPrincipalRes;
}

export interface WithdrawalRecordRes {
  amount: number;
  payNowNumber?: string | null;
  /** "PayNow" or "CardRefund" */
  method: string;
}

export interface WithdrawalStatusRes {
  status?: string | null;
}

export interface WithdrawalCompleteRes {
  completedAt: string;
  note?: string | null;
  receipt?: string | null;
}

export interface WithdrawalPayoutRes {
  confirmationNumber?: string | null;
  fee: number;
  reconcileAttempts: number;
}

export interface WithdrawalPrincipalRes {
  id: string;
  createAt: string;
  status: WithdrawalStatusRes;
  record: WithdrawalRecordRes;
  complete: WithdrawalCompleteRes;
  payout?: WithdrawalPayoutRes | null;
}

export interface WithdrawalRefundRes {
  paymentIntentId: string;
  airwallexRefundId?: string | null;
  amount: number;
  status: string;
  createdAt: string;
  settledAt?: string | null;
  lastError?: string | null;
  acquirerReferenceNumber?: string | null;
  gatewayStatus?: string | null;
  gatewayCheckedAt?: string | null;
}

export interface WithdrawalRes {
  principal: WithdrawalPrincipalRes;
  user: MoneyUser;
  completer: MoneyUser;
  refunds: WithdrawalRefundRes[];
}

/** A withdrawal request as the create dialog builds it. */
export interface CreateWithdrawalReq {
  amount: number;
  payNowNumber?: string | null;
  method?: string | null;
}

/** The checkout intent a top-up starts. */
export interface DepositIntent {
  externalReference?: string | null;
  secret?: string | null;
}

/** Admin wallet movements share one body. */
export interface TransferReq {
  amount: number;
  desc: string;
}

export type TransferKind = 'adminIn' | 'adminOut' | 'promo';

export type WithdrawalAction =
  | 'approve'
  | 'cancel'
  | 'reject'
  | 'completeManual'
  | 'reconcile'
  | 'forceComplete'
  | 'requeue';
