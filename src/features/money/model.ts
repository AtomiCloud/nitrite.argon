/**
 * The ONE file in this feature that touches the generated zinc contracts.
 * Feature code imports its models from here, so a contract change is a one-file change
 * and the gateway (gateway.ts) is the only place that talks to the client.
 */
export type {
  CreateWithdrawalReq,
  FeeRes,
  RefundablePoolRes,
  TransactionPrincipalRes,
  TransactionRes,
  WalletPrincipalRes,
  WalletRes,
  WithdrawalPrincipalRes,
  WithdrawalRecordRes,
  WithdrawalRefundRes,
  WithdrawalRes,
  WithdrawalSettingsRes,
} from '@/lib/api/core/data-contracts';
