import { browserApi } from '@/lib/api/browser';
import type { Api } from '@/lib/api/core/Api';
import { callApi, type ApiResult } from '@/lib/api/problem';
import {
  mapped,
  toDepositIntent,
  toFee,
  toRefundablePool,
  toWireCreateWithdrawal,
  toWithdrawalSettings,
} from './mappers';
import type {
  CreateWithdrawalReq,
  DepositIntent,
  FeeRes,
  RefundablePoolRes,
  TransferKind,
  TransferReq,
  WithdrawalAction,
  WithdrawalSettingsRes,
} from './model';

type MoneyClient = Pick<
  Api<unknown>,
  | 'vFeeDetail'
  | 'vWithdrawalRefundableDetail'
  | 'vWithdrawalSettingsCurrentDetail'
  | 'vWithdrawalCreate'
  | 'vPaymentCreate'
  | 'vAdminInflowCreate'
  | 'vAdminOutflowCreate'
  | 'vAdminPromoCreate'
  | 'vWithdrawalApproveCreate'
  | 'vWithdrawalCancelCreate'
  | 'vWithdrawalRejectCreate'
  | 'vWithdrawalCompleteCreate'
  | 'vWithdrawalReconcileCreate'
  | 'vWithdrawalCompletePayoutCreate'
  | 'vWithdrawalRequeueCreate'
>;

/** What an admin/user action on a withdrawal needs besides its id. */
export interface WithdrawalActionInput {
  /** Owner of the withdrawal, for the cancel route. */
  cancelUserId: string;
  note: string;
  /** Receipt for manual completion. */
  file: File | null;
}

const dropData = <T>(r: ApiResult<T>): ApiResult<null> => (r.ok ? { ok: true, data: null } : r);

/** Data adapter for the money client components: the only place they reach the generated client. */
export function moneyApi(client: MoneyClient = browserApi()) {
  return {
    fee(failure: string): Promise<ApiResult<FeeRes>> {
      return mapped(
        callApi(() => client.vFeeDetail('Withdrawal', '1.0'), failure),
        toFee,
      );
    },
    refundablePool(userId: string, failure: string): Promise<ApiResult<RefundablePoolRes>> {
      return mapped(
        callApi(() => client.vWithdrawalRefundableDetail(userId, '1.0'), failure),
        toRefundablePool,
      );
    },
    withdrawalSettings(failure: string): Promise<ApiResult<WithdrawalSettingsRes>> {
      return mapped(
        callApi(() => client.vWithdrawalSettingsCurrentDetail('1.0'), failure),
        toWithdrawalSettings,
      );
    },
    async createWithdrawal(userId: string, req: CreateWithdrawalReq, failure: string): Promise<ApiResult<null>> {
      return dropData(
        await callApi(() => client.vWithdrawalCreate(userId, '1.0', toWireCreateWithdrawal(req)), failure),
      );
    },
    startDeposit(walletId: string, userId: string, amount: number, failure: string): Promise<ApiResult<DepositIntent>> {
      return mapped(
        callApi(() => client.vPaymentCreate(walletId, '1.0', { amount, currency: 'SGD' }, { userId }), failure),
        toDepositIntent,
      );
    },
    async transfer(kind: TransferKind, userId: string, body: TransferReq, failure: string): Promise<ApiResult<null>> {
      const wire = { amount: body.amount, desc: body.desc };
      return dropData(
        await callApi(
          () =>
            kind === 'adminIn'
              ? client.vAdminInflowCreate(userId, '1.0', wire)
              : kind === 'adminOut'
                ? client.vAdminOutflowCreate(userId, '1.0', wire)
                : client.vAdminPromoCreate(userId, '1.0', wire),
          failure,
        ),
      );
    },
    async actOnWithdrawal(
      action: WithdrawalAction,
      id: string,
      input: WithdrawalActionInput,
      failure: string,
    ): Promise<ApiResult<null>> {
      return dropData(
        await callApi(() => {
          switch (action) {
            case 'approve':
              return client.vWithdrawalApproveCreate(id, '1.0');
            case 'cancel':
              return client.vWithdrawalCancelCreate(id, input.cancelUserId, '1.0', { note: input.note });
            case 'reject':
              return client.vWithdrawalRejectCreate(id, '1.0', { note: input.note });
            case 'completeManual':
              return client.vWithdrawalCompleteCreate(id, '1.0', { file: input.file ?? undefined });
            case 'reconcile':
              return client.vWithdrawalReconcileCreate(id, '1.0');
            case 'forceComplete':
              return client.vWithdrawalCompletePayoutCreate(id, '1.0');
            case 'requeue':
              return client.vWithdrawalRequeueCreate(id, '1.0');
          }
        }, failure),
      );
    },
  };
}
