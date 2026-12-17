import { describe, expect, it } from 'vitest';
import type {
  WalletPrincipalRes as WireWalletPrincipal,
  WithdrawalPrincipalRes as WireWithdrawalPrincipal,
  WithdrawalRefundRes as WireRefund,
} from '@/lib/api/core/data-contracts';
import {
  amountDirection,
  isBucket,
  mapped,
  toDepositIntent,
  toFee,
  toRefundablePool,
  toTransaction,
  toTransactionPrincipal,
  toWallet,
  toWalletPrincipal,
  toWireCreateWithdrawal,
  toWithdrawal,
  toWithdrawalPrincipal,
  toWithdrawalRefund,
  toWithdrawalSettings,
} from './mappers';

const wireWallet: WireWalletPrincipal = {
  id: 'w1',
  userId: 'u1',
  usable: 10,
  withdrawReserve: 2,
  bookingReserve: 3,
};
const wireWithdrawal: WireWithdrawalPrincipal = {
  id: 'wd1',
  createAt: '2026-12-01T00:00:00Z',
  status: { status: 'Completed' },
  record: { amount: 20, payNowNumber: '91234567', method: 'PayNow' },
  complete: { completedAt: '2026-12-02T00:00:00Z', note: 'ok', receipt: 'https://r/1' },
  payout: { confirmationNumber: 'C1', fee: 0.5, reconcileAttempts: 2 },
};
const wireRefund: WireRefund = {
  paymentIntentId: 'int_1',
  airwallexRefundId: 'rf_1',
  amount: 5,
  status: 'Settled',
  createdAt: '2026-12-01T00:00:00Z',
  settledAt: '2026-12-03T00:00:00Z',
  lastError: null,
  acquirerReferenceNumber: 'ARN1',
  gatewayStatus: 'SETTLED',
  gatewayCheckedAt: '2026-12-03T01:00:00Z',
};

describe('money mappers', () => {
  it('maps a fee field by field', () => {
    // Arrange
    const wire = { percentage: 1.5, flatAmount: 0.2, cap: 5 };
    // Act
    const fee = toFee(wire);
    // Assert
    expect(fee).toEqual({ percentage: 1.5, flatAmount: 0.2, cap: 5 });
  });

  it('keeps an absent fee cap absent', () => {
    // Arrange
    const wire = { percentage: 1, flatAmount: 0 };
    // Act
    const fee = toFee(wire);
    // Assert
    expect(fee.cap).toBeUndefined();
  });

  it('maps the refundable pool', () => {
    // Arrange
    const wire = { pool: 42, windowDays: 90 };
    // Act
    const pool = toRefundablePool(wire);
    // Assert
    expect(pool).toEqual({ pool: 42, windowDays: 90 });
  });

  it('maps withdrawal settings', () => {
    // Arrange
    const wire = { cardRefundEnabled: true, payNowMode: 'FallbackOnly', sweepEnabled: false };
    // Act
    const settings = toWithdrawalSettings(wire);
    // Assert
    expect(settings).toEqual({ cardRefundEnabled: true, payNowMode: 'FallbackOnly', sweepEnabled: false });
  });

  it('maps a wallet principal', () => {
    // Arrange
    const wire = wireWallet;
    // Act
    const wallet = toWalletPrincipal(wire);
    // Assert
    expect(wallet).toEqual(wireWallet);
  });

  it('maps a wallet and keeps only the user fields the feature reads', () => {
    // Arrange
    const wire = {
      principal: wireWallet,
      user: {
        id: 'u1',
        username: 'tan',
        email: 'tan@example.com',
        roles: ['Admin'],
        emailVerified: true,
        marketingConsent: false,
        marketingConsentAt: null,
      },
    };
    // Act
    const wallet = toWallet(wire);
    // Assert
    expect(wallet).toEqual({ principal: wireWallet, user: { id: 'u1', username: 'tan' } });
  });

  it('maps a transaction principal', () => {
    // Arrange
    const wire = {
      id: 't1',
      createdAt: '2026-12-01T00:00:00Z',
      name: 'Top up',
      description: 'desc',
      transactionType: 'Deposit',
      amount: 12,
      from: 'a',
      to: 'b',
    };
    // Act
    const tx = toTransactionPrincipal(wire);
    // Assert
    expect(tx).toEqual(wire);
  });

  it('maps a transaction with its wallet', () => {
    // Arrange
    const principal = { id: 't1', createdAt: '2026-12-01T00:00:00Z', amount: 1 };
    // Act
    const tx = toTransaction({ principal, wallet: wireWallet });
    // Assert
    expect(tx.wallet).toEqual(wireWallet);
    expect(tx.principal).toMatchObject({ id: 't1', amount: 1 });
  });

  it('maps a withdrawal principal including its payout', () => {
    // Arrange
    const wire = wireWithdrawal;
    // Act
    const w = toWithdrawalPrincipal(wire);
    // Assert
    expect(w).toEqual(wireWithdrawal);
  });

  it('leaves a missing payout as is', () => {
    // Arrange
    const wire: WireWithdrawalPrincipal = { ...wireWithdrawal, payout: null };
    // Act
    const w = toWithdrawalPrincipal(wire);
    // Assert
    expect(w.payout).toBeNull();
  });

  it('maps a refund slice', () => {
    // Arrange
    const wire = wireRefund;
    // Act
    const refund = toWithdrawalRefund(wire);
    // Assert
    expect(refund).toEqual(wireRefund);
  });

  it('maps a withdrawal with user, completer and refunds, dropping unused fields', () => {
    // Arrange
    const wire = {
      principal: wireWithdrawal,
      user: { id: 'u1', username: 'tan', email: 'x@y.z', marketingConsent: false, marketingConsentAt: null },
      completer: { id: 'a1', username: 'admin', marketingConsent: false, marketingConsentAt: null },
      wallet: wireWallet,
      refunds: [wireRefund],
    };
    // Act
    const w = toWithdrawal(wire);
    // Assert
    expect(w).toEqual({
      principal: wireWithdrawal,
      user: { id: 'u1', username: 'tan' },
      completer: { id: 'a1', username: 'admin' },
      refunds: [wireRefund],
    });
  });

  it('reads a withdrawal that predates refunds as having none', () => {
    // Arrange
    const wire = { principal: wireWithdrawal, user: {}, completer: {}, wallet: wireWallet } as never;
    // Act
    const w = toWithdrawal(wire);
    // Assert
    expect(w.refunds).toEqual([]);
  });

  it('maps a checkout intent and drops the rest of the payment', () => {
    // Arrange
    const wire = {
      id: 'p1',
      externalReference: 'int_1',
      secret: 's3',
      gateway: 'Airwallex',
      createdAt: '2026-12-01T00:00:00Z',
      amount: 5,
      statuses: {},
      lastUpdated: '2026-12-01T00:00:00Z',
    };
    // Act
    const intent = toDepositIntent(wire);
    // Assert
    expect(intent).toEqual({ externalReference: 'int_1', secret: 's3' });
  });

  it('maps an owned withdrawal request to the wire request', () => {
    // Arrange
    const req = { amount: 7, payNowNumber: '91234567', method: 'PayNow' };
    // Act
    const wire = toWireCreateWithdrawal(req);
    // Assert
    expect(wire).toEqual({ amount: 7, payNowNumber: '91234567', method: 'PayNow' });
  });

  it('maps only the success payload and passes failures through untouched', async () => {
    // Arrange
    const problem = { kind: 'server' as const, code: 'x', status: 500, title: 't', message: 'm', traceId: 'local' };
    // Act
    const ok = await mapped(Promise.resolve({ ok: true as const, data: 2 }), n => n * 2);
    const bad = await mapped(Promise.resolve({ ok: false as const, problem: problem as never }), (n: number) => n * 2);
    // Assert
    expect(ok).toEqual({ ok: true, data: 4 });
    expect(bad).toEqual({ ok: false, problem });
  });
});

describe('amountDirection', () => {
  it('is a credit when money goes into the usable balance', () => {
    // arrange + act
    const direction = amountDirection('Card', 'Usable');
    // assert
    expect(direction).toBe('credit');
  });

  it('is a credit when a held amount is released back to usable', () => {
    expect(amountDirection('BookingReserve', 'Usable')).toBe('credit');
  });

  it('is a debit when money leaves the usable balance', () => {
    expect(amountDirection('Usable', 'BookingReserve')).toBe('debit');
  });

  it('is neutral when usable is not involved', () => {
    expect(amountDirection('BookingReserve', 'Card')).toBe('none');
  });

  it('is neutral when from and to are both missing', () => {
    expect(amountDirection(null, undefined)).toBe('none');
  });
});

describe('isBucket', () => {
  it('knows the buckets with a plain-words label', () => {
    expect(isBucket('Usable')).toBe(true);
    expect(isBucket('Whatever')).toBe(false);
    expect(isBucket(null)).toBe(false);
  });
});
