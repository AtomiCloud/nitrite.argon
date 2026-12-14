import { describe, expect, it, vi } from 'vitest';
import { moneyApi } from './api';

const ok = (data: unknown) => Promise.resolve({ ok: true, data, status: 200 });
const bad = () =>
  Promise.reject({
    ok: false,
    data: null,
    status: 409,
    statusText: 'x',
    error: {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/entity_conflict',
      title: 'Nope',
      status: 409,
      detail: 'Already done',
    },
  });
const input = { cancelUserId: 'u1', note: 'because', file: null };

describe('moneyApi', () => {
  it('maps the withdrawal fee to the owned model', async () => {
    // Arrange
    const client = { vFeeDetail: vi.fn(() => ok({ percentage: 1, flatAmount: 0.5, cap: null, extra: 1 })) };
    // Act
    const r = await moneyApi(client as never).fee('fail');
    // Assert
    expect(r).toEqual({ ok: true, data: { percentage: 1, flatAmount: 0.5, cap: null } });
    expect(client.vFeeDetail).toHaveBeenCalledWith('Withdrawal', '1.0');
  });

  it('loads the refundable pool for the user and the current settings', async () => {
    // Arrange
    const client = {
      vWithdrawalRefundableDetail: vi.fn(() => ok({ pool: 9, windowDays: 30 })),
      vWithdrawalSettingsCurrentDetail: vi.fn(() =>
        ok({ cardRefundEnabled: false, payNowMode: 'Enabled', sweepEnabled: true }),
      ),
    };
    // Act
    const pool = await moneyApi(client as never).refundablePool('u1', 'fail');
    const settings = await moneyApi(client as never).withdrawalSettings('fail');
    // Assert
    expect(pool).toEqual({ ok: true, data: { pool: 9, windowDays: 30 } });
    expect(settings).toEqual({
      ok: true,
      data: { cardRefundEnabled: false, payNowMode: 'Enabled', sweepEnabled: true },
    });
    expect(client.vWithdrawalRefundableDetail).toHaveBeenCalledWith('u1', '1.0');
  });

  it('creates a withdrawal from the owned request and returns no payload', async () => {
    // Arrange
    const client = { vWithdrawalCreate: vi.fn(() => ok({ id: 'wd' })) };
    // Act
    const r = await moneyApi(client as never).createWithdrawal('u1', { amount: 5, method: 'CardRefund' }, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client.vWithdrawalCreate).toHaveBeenCalledWith('u1', '1.0', {
      amount: 5,
      payNowNumber: undefined,
      method: 'CardRefund',
    });
  });

  it('starts a deposit in SGD scoped to the user and maps the checkout intent', async () => {
    // Arrange
    const client = { vPaymentCreate: vi.fn(() => ok({ id: 'p', externalReference: 'int_1', secret: 's' })) };
    // Act
    const r = await moneyApi(client as never).startDeposit('w1', 'u1', 25, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: { externalReference: 'int_1', secret: 's' } });
    expect(client.vPaymentCreate).toHaveBeenCalledWith('w1', '1.0', { amount: 25, currency: 'SGD' }, { userId: 'u1' });
  });

  it.each([
    ['adminIn', 'vAdminInflowCreate'],
    ['adminOut', 'vAdminOutflowCreate'],
    ['promo', 'vAdminPromoCreate'],
  ] as const)('routes a %s transfer to %s', async (kind, method) => {
    // Arrange
    const client = { [method]: vi.fn(() => ok({})) };
    // Act
    const r = await moneyApi(client as never).transfer(kind, 'u1', { amount: 3, desc: 'gift' }, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client[method]).toHaveBeenCalledWith('u1', '1.0', { amount: 3, desc: 'gift' });
  });

  it.each([
    ['approve', 'vWithdrawalApproveCreate', ['wd', '1.0']],
    ['cancel', 'vWithdrawalCancelCreate', ['wd', 'u1', '1.0', { note: 'because' }]],
    ['reject', 'vWithdrawalRejectCreate', ['wd', '1.0', { note: 'because' }]],
    ['reconcile', 'vWithdrawalReconcileCreate', ['wd', '1.0']],
    ['forceComplete', 'vWithdrawalCompletePayoutCreate', ['wd', '1.0']],
    ['requeue', 'vWithdrawalRequeueCreate', ['wd', '1.0']],
  ] as const)('routes the %s action to %s', async (action, method, args) => {
    // Arrange
    const client = { [method]: vi.fn(() => ok({ id: 'wd' })) };
    // Act
    const r = await moneyApi(client as never).actOnWithdrawal(action, 'wd', input, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client[method]).toHaveBeenCalledWith(...args);
  });

  it('uploads the receipt on manual completion', async () => {
    // Arrange
    const file = new File(['x'], 'r.png');
    const client = { vWithdrawalCompleteCreate: vi.fn(() => ok({ id: 'wd' })) };
    // Act
    const r = await moneyApi(client as never).actOnWithdrawal('completeManual', 'wd', { ...input, file }, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client.vWithdrawalCompleteCreate).toHaveBeenCalledWith('wd', '1.0', { file });
  });

  it('returns a classified failure, not a raw problem, when an action fails', async () => {
    // Arrange
    const client = { vWithdrawalApproveCreate: vi.fn(bad) };
    // Act
    const r = await moneyApi(client as never).actOnWithdrawal('approve', 'wd', input, 'fail');
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { kind: 'conflict', message: 'Already done' } });
  });
});
