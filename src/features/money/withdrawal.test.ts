import { messages } from './test-messages';
import { describe, it, expect } from 'vitest';
// the schemas are zod/mini; $ZodError is the shared base class of classic and mini errors
import { $ZodError as ZodError } from 'zod/v4/core';
import {
  DEFAULT_WITHDRAWAL_SETTINGS,
  cardRefundTitleI18nKey,
  completeManualI18nPrefix,
  isCardRefund,
  isParkedCardRefund,
  makeCreateWithdrawalSchema,
  methodAvailability,
  rmiActions,
  REFUND_STATUS_BADGE,
  REFUND_SLOW_DAYS,
  refundProgress,
  shortenId,
  sliceError,
  sliceErrors,
  toCreateWithdrawalReq,
  withdrawalNet,
  type WithdrawalMethod,
} from './withdrawal';
import type { WithdrawalRefundRes } from './model';

// Importing the schema factory pulls in `@/lib/i18n`, which registers the
// en/zh/ms catalogs and runs svelte-i18n `init` at module load. Warm all three
// dictionaries so the standalone formatter can resolve every
// `withdrawals.create.*` key (same setup as Wallets/transfer.test.ts).

type Opts = { usable: number; method: WithdrawalMethod; pool: number | null };

function issueFor(opts: Opts, value: unknown, locale: 'en' | 'zh' | 'ms' = 'en'): string[] {
  try {
    makeCreateWithdrawalSchema(messages(locale), opts).parse(value);
  } catch (e) {
    if (e instanceof ZodError) return e.issues.map(i => i.message);
    throw e;
  }
  return [];
}

describe('makeCreateWithdrawalSchema — CardRefund', () => {
  const opts: Opts = { usable: 100, method: 'CardRefund', pool: 40 };

  it('accepts an amount within both the wallet and the pool, without a PayNow number', () => {
    // Arrange: `opts` is the shared card-refund options above
    // Act
    const v = makeCreateWithdrawalSchema(messages('en'), opts).parse({ amount: 40 });
    // Assert
    expect(v).toEqual({ amount: 40 });
  });

  it('rejects amounts above the refundable pool', () => {
    // Arrange: `opts` is the shared card-refund options above
    // Act
    const issues = issueFor(opts, { amount: 40.01 });
    // Assert
    expect(issues).toEqual(['Amount must be within what is refundable to your cards']);
  });

  it('rejects amounts above the wallet even when the pool is larger', () => {
    // Arrange
    const rich: Opts = { usable: 30, method: 'CardRefund', pool: 500 };
    // Act
    const issues = issueFor(rich, { amount: 31 });
    // Assert
    expect(issues).toEqual(['Amount must be less than or equal to your usable balance']);
  });

  it('rejects zero and non-finite amounts', () => {
    // Arrange: `opts` is the shared card-refund options above
    // Act
    const zero = issueFor(opts, { amount: 0 });
    const nonFinite = issueFor(opts, { amount: Infinity });
    // Assert
    expect(zero).toContain('Amount must be greater than 0');
    expect(nonFinite.length).toBeGreaterThan(0);
  });

  it('omits the pool bound while the pool is unknown (null) — the component blocks submit separately', () => {
    // Arrange
    const loading: Opts = { usable: 100, method: 'CardRefund', pool: null };
    // Act
    const issues = issueFor(loading, { amount: 99 });
    // Assert
    expect(issues).toEqual([]);
  });

  it('ignores any stray payNowNumber input (field is hidden in card mode)', () => {
    // Arrange: `opts` is the shared card-refund options above
    // Act
    const v = makeCreateWithdrawalSchema(messages('en'), opts).parse({ amount: 10, payNowNumber: '12345678' });
    // Assert
    expect(v).toEqual({ amount: 10 });
  });

  it('localizes the pool-bound message (zh/ms differ from en)', () => {
    // Arrange: `opts` is the shared card-refund options above
    // Act
    const messages = (['en', 'zh', 'ms'] as const).map(l => issueFor(opts, { amount: 41 }, l)[0]);
    const distinct = new Set(messages).size;
    // Assert
    expect(distinct).toBe(3);
    expect(messages[1]).not.toContain('Amount must be');
  });
});

describe('makeCreateWithdrawalSchema — PayNow', () => {
  const opts: Opts = { usable: 100, method: 'PayNow', pool: null };

  it('requires an 8-digit PayNow number', () => {
    // Arrange: `opts` is the shared PayNow options above
    // Act
    const tooShort = issueFor(opts, { amount: 10, payNowNumber: '1234567' });
    const empty = issueFor(opts, { amount: 10, payNowNumber: '' });
    const valid = issueFor(opts, { amount: 10, payNowNumber: '91234567' });
    // Assert
    expect(tooShort).toEqual(['PayNow number must be exactly 8 digits']);
    expect(empty).toEqual(['PayNow number must be exactly 8 digits']);
    expect(valid).toEqual([]);
  });

  it('never applies a pool bound, even if a pool is passed', () => {
    // Arrange
    const withPool: Opts = { usable: 100, method: 'PayNow', pool: 5 };
    // Act
    const issues = issueFor(withPool, { amount: 50, payNowNumber: '91234567' });
    // Assert
    expect(issues).toEqual([]);
  });
});

describe('methodAvailability', () => {
  const on = { cardRefundEnabled: true };
  const off = { cardRefundEnabled: false };

  describe('card option', () => {
    it('is selectable when the policy allows card refunds', () => {
      // Arrange: inputs are inline
      // Act
      const card = methodAvailability({ ...on, payNowMode: 'Enabled' }, 100, 10).card;
      // Assert
      expect(card).toBe('selectable');
    });

    it('is disabled (visible, with a note) when the policy turns card refunds off', () => {
      // Arrange: inputs are inline
      // Act
      const card = methodAvailability({ ...off, payNowMode: 'Enabled' }, 100, 10).card;
      // Assert
      expect(card).toBe('disabled');
    });
  });

  describe('payNow — mode Enabled', () => {
    it('is always selectable, regardless of pool and amount', () => {
      // Arrange: inputs are inline
      // Act
      const funded = methodAvailability({ ...on, payNowMode: 'Enabled' }, 100, 10).payNow;
      const unknownPool = methodAvailability({ ...on, payNowMode: 'Enabled' }, null, 0).payNow;
      // Assert
      expect(funded).toBe('selectable');
      expect(unknownPool).toBe('selectable');
    });
  });

  describe('payNow — mode Disabled', () => {
    it('is hidden entirely', () => {
      // Arrange: inputs are inline
      // Act
      const payNow = methodAvailability({ ...on, payNowMode: 'Disabled' }, 100, 500).payNow;
      // Assert
      expect(payNow).toBe('hidden');
    });
  });

  describe('payNow — mode FallbackOnly', () => {
    const s = { ...on, payNowMode: 'FallbackOnly' };

    it('stays locked while the amount is within the pool', () => {
      // Arrange: `s` is the shared FallbackOnly settings above
      // Act
      const payNow = methodAvailability(s, 100, 50).payNow;
      // Assert
      expect(payNow).toBe('locked');
    });

    it('stays locked at exactly the pool boundary (zinc unlocks strictly on pool < amount)', () => {
      // Arrange: `s` is the shared FallbackOnly settings above
      // Act
      const payNow = methodAvailability(s, 100, 100).payNow;
      // Assert
      expect(payNow).toBe('locked');
    });

    it('unlocks reactively once the amount exceeds the pool', () => {
      // Arrange: `s` is the shared FallbackOnly settings above
      // Act
      const payNow = methodAvailability(s, 100, 100.01).payNow;
      // Assert
      expect(payNow).toBe('selectable');
    });

    it('unlocks for any positive amount when the pool is zero', () => {
      // Arrange: `s` is the shared FallbackOnly settings above
      // Act
      const payNow = methodAvailability(s, 0, 0.01).payNow;
      // Assert
      expect(payNow).toBe('selectable');
    });

    it('stays locked while the pool is unknown (loading/failed) or the amount is not a number', () => {
      // Arrange: `s` is the shared FallbackOnly settings above
      // Act
      const unknownPool = methodAvailability(s, null, 500).payNow;
      const notANumber = methodAvailability(s, 100, NaN).payNow;
      // Assert
      expect(unknownPool).toBe('locked');
      expect(notANumber).toBe('locked');
    });

    it('treats an unknown mode as FallbackOnly (conservative default)', () => {
      // Arrange: inputs are inline
      // Act
      const withinPool = methodAvailability({ ...on, payNowMode: 'SomethingNew' }, 100, 50).payNow;
      const abovePool = methodAvailability({ ...on, payNowMode: 'SomethingNew' }, 100, 200).payNow;
      // Assert
      expect(withinPool).toBe('locked');
      expect(abovePool).toBe('selectable');
    });
  });

  describe('unavailable — no rail open at all', () => {
    it('flags card-off + payNow-hidden as fully unavailable', () => {
      // Arrange: inputs are inline
      // Act
      const a = methodAvailability({ ...off, payNowMode: 'Disabled' }, 100, 10);
      // Assert
      expect(a).toEqual({ card: 'disabled', payNow: 'hidden', unavailable: true });
    });

    it('is not flagged while any rail can (eventually) be used', () => {
      // Arrange: inputs are inline
      // Act
      // card off but PayNow reachable via fallback
      const fallbackOnly = methodAvailability({ ...off, payNowMode: 'FallbackOnly' }, 100, 10).unavailable;
      // paynow hidden but card on
      const payNowHidden = methodAvailability({ ...on, payNowMode: 'Disabled' }, 100, 10).unavailable;
      // Assert
      expect(fallbackOnly).toBe(false);
      expect(payNowHidden).toBe(false);
    });
  });

  it('zinc defaults (card on, FallbackOnly, sweep off) produce the pre-settings UI: card selectable, PayNow locked', () => {
    // Arrange: inputs are inline
    // Act
    const a = methodAvailability(DEFAULT_WITHDRAWAL_SETTINGS, null, 0);
    // Assert
    expect(a).toEqual({ card: 'selectable', payNow: 'locked', unavailable: false });
    expect(DEFAULT_WITHDRAWAL_SETTINGS.sweepEnabled).toBe(false);
  });
});

describe('toCreateWithdrawalReq', () => {
  it('CardRefund sends method without any payNowNumber (zinc rejects one)', () => {
    // Arrange: inputs are inline
    // Act
    const req = toCreateWithdrawalReq('CardRefund', { amount: 25, payNowNumber: '91234567' });
    // Assert
    expect(req).toEqual({ amount: 25, method: 'CardRefund' });
    expect('payNowNumber' in req).toBe(false);
  });

  it('PayNow sends the number and the explicit method', () => {
    // Arrange: inputs are inline
    // Act
    const req = toCreateWithdrawalReq('PayNow', { amount: 25, payNowNumber: '91234567' });
    // Assert
    expect(req).toEqual({
      amount: 25,
      payNowNumber: '91234567',
      method: 'PayNow',
    });
  });
});

describe('isCardRefund', () => {
  it('reads CardRefund records', () => {
    // Arrange: inputs are inline
    // Act
    const cardRefund = isCardRefund({ method: 'CardRefund' });
    // Assert
    expect(cardRefund).toBe(true);
  });

  it('reads PayNow and legacy (missing-method) records as PayNow', () => {
    // Arrange: inputs are inline
    // Act
    const payNow = isCardRefund({ method: 'PayNow' });
    const legacy = isCardRefund({ method: undefined as unknown as string });
    // Assert
    expect(payNow).toBe(false);
    expect(legacy).toBe(false);
  });
});

describe('shortenId', () => {
  it('shortens long gateway ids, keeping head and tail', () => {
    // Arrange: inputs are inline
    // Act
    const short = shortenId('int_hkdmr4nx9ghxxvpndns');
    // Assert
    expect(short).toBe('int_hkdmr4…ndns');
  });

  it('leaves short ids untouched', () => {
    // Arrange: inputs are inline
    // Act
    const short = shortenId('int_short');
    // exactly at the head+tail+1 boundary stays whole
    const atBoundary = shortenId('123456789012345');
    // Assert
    expect(short).toBe('int_short');
    expect(atBoundary).toBe('123456789012345');
  });
});

describe('REFUND_STATUS_BADGE', () => {
  it('covers exactly the three zinc refund statuses with the spec colors', () => {
    // Arrange: nothing to set up
    // Act: REFUND_STATUS_BADGE is a plain module constant — there is nothing to invoke
    // Assert
    expect(REFUND_STATUS_BADGE).toEqual({
      Created: 'bg-amber-500',
      Settled: 'bg-green-500',
      Failed: 'bg-red-500',
    });
  });
});

describe('cardRefundTitleI18nKey', () => {
  // The honest card-refund title must differentiate "the money has actually
  // landed on the card" (Completed → "refunded") from "we initiated a refund
  // against the card and are waiting on Airwallex" (everything else →
  // "initiated" / "pending").
  const INITIATED_STATES = ['Pending', 'Processing', 'Cancel', 'Rejected', 'RequireManualIntervention'] as const;

  it('only Completed reads as fully "refunded"', () => {
    // Arrange: inputs are inline
    // Act
    const key = cardRefundTitleI18nKey('Completed');
    // Assert
    expect(key).toBe('withdrawals.card.amountToCardCompleted');
  });

  it('maps every non-Completed zinc status to a non-refunded phrasing', () => {
    // Arrange: the data is the INITIATED_STATES table shared by this describe
    // Act
    const keys = INITIATED_STATES.map(status => cardRefundTitleI18nKey(status));
    // Assert
    for (const key of keys) {
      expect(key).not.toBe('withdrawals.card.amountToCardCompleted');
      expect(key.startsWith('withdrawals.card.amountToCard')).toBe(true);
    }
  });

  it('falls back to the Pending key for unknown / null / undefined statuses so the UI never breaks', () => {
    // Arrange
    // The withdrawal row's status is typed `string | null | undefined` on
    // the wire; unknown strings, null, and undefined must all land on the
    // most conservative (Pending) wording — no claim about whether the
    // refund is in flight.
    // Act
    const unknown = cardRefundTitleI18nKey('SomethingNew');
    const fromNull = cardRefundTitleI18nKey(null);
    const fromUndefined = cardRefundTitleI18nKey(undefined);
    // Assert
    expect(unknown).toBe('withdrawals.card.amountToCardPending');
    expect(fromNull).toBe('withdrawals.card.amountToCardPending');
    expect(fromUndefined).toBe('withdrawals.card.amountToCardPending');
  });
});

describe('sliceError', () => {
  it('returns the trimmed message when one is recorded', () => {
    // Arrange: inputs are inline
    // Act
    const message = sliceError({ lastError: '  card_expired: The card has expired  ' });
    // Assert
    expect(message).toBe('card_expired: The card has expired');
  });

  it('returns null for null / undefined / blank messages', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = sliceError({ lastError: null });
    const fromUndefined = sliceError({ lastError: undefined });
    const fromMissing = sliceError({});
    const fromBlank = sliceError({ lastError: '   ' });
    // Assert
    expect(fromNull).toBeNull();
    expect(fromUndefined).toBeNull();
    expect(fromMissing).toBeNull();
    expect(fromBlank).toBeNull();
  });
});

describe('sliceErrors', () => {
  const slice = (paymentIntentId: string, lastError?: string | null): WithdrawalRefundRes => ({
    paymentIntentId,
    amount: 10,
    status: 'Failed',
    createdAt: '2026-10-01T00:00:00Z',
    lastError,
  });
  const card = { record: { method: 'CardRefund' } };

  it('lists only the slices with a rejection message, in fragment order', () => {
    // Arrange: inputs are inline
    // Act
    const errors = sliceErrors({
      principal: card,
      refunds: [slice('int_a', 'insufficient balance'), slice('int_b', null), slice('int_c', 'card_expired')],
    });
    // Assert
    expect(errors).toEqual([
      { paymentIntentId: 'int_a', message: 'insufficient balance' },
      { paymentIntentId: 'int_c', message: 'card_expired' },
    ]);
  });

  it('is empty when no slice carries a message', () => {
    // Arrange: inputs are inline
    // Act
    const errors = sliceErrors({ principal: card, refunds: [slice('int_a'), slice('int_b', '  ')] });
    // Assert
    expect(errors).toEqual([]);
  });

  it('is empty for missing refunds (pre-#36 responses)', () => {
    // Arrange: inputs are inline
    // Act
    const fromUndefined = sliceErrors({ principal: card, refunds: undefined });
    const fromNull = sliceErrors({ principal: card, refunds: null });
    // Assert
    expect(fromUndefined).toEqual([]);
    expect(fromNull).toEqual([]);
  });

  it('is always empty for PayNow withdrawals, even with stray slice errors', () => {
    // Arrange: inputs are inline
    // Act
    const errors = sliceErrors({ principal: { record: { method: 'PayNow' } }, refunds: [slice('int_a', 'rejected')] });
    // Assert
    expect(errors).toEqual([]);
  });
});

const parked = (method: WithdrawalMethod, status = 'RequireManualIntervention') =>
  ({ status: { status }, record: { method } }) as Parameters<typeof rmiActions>[0];

describe('isParkedCardRefund', () => {
  it('is true only for a card refund in RequireManualIntervention', () => {
    // Arrange: inputs are inline
    // Act
    const parkedCardRefund = isParkedCardRefund(parked('CardRefund'));
    const parkedPayNow = isParkedCardRefund(parked('PayNow'));
    const pendingCardRefund = isParkedCardRefund(parked('CardRefund', 'Pending'));
    const processingCardRefund = isParkedCardRefund(parked('CardRefund', 'Processing'));
    // Assert
    expect(parkedCardRefund).toBe(true);
    expect(parkedPayNow).toBe(false);
    expect(pendingCardRefund).toBe(false);
    expect(processingCardRefund).toBe(false);
  });
});

describe('rmiActions', () => {
  it('keeps the PayNow alert exactly as before', () => {
    // Arrange: inputs are inline
    // Act
    const actions = rmiActions(parked('PayNow'));
    // Assert
    expect(actions).toEqual({
      forceComplete: true,
      completeManual: false,
      confirmationLines: true,
      chooseActionKey: 'withdrawals.rmi.chooseAction',
    });
  });

  it('swaps force complete for the manual completion on card refunds', () => {
    // Arrange: inputs are inline
    // Act
    const actions = rmiActions(parked('CardRefund'));
    // Assert
    expect(actions).toEqual({
      forceComplete: false,
      completeManual: true,
      confirmationLines: false,
      chooseActionKey: 'withdrawals.rmi.chooseActionCard',
    });
  });

  it('treats a record without a method (pre-#36) as PayNow', () => {
    // Arrange
    const legacy = { status: { status: 'RequireManualIntervention' }, record: {} } as Parameters<typeof rmiActions>[0];
    // Act
    const actions = rmiActions(legacy);
    // Assert
    expect(actions.forceComplete).toBe(true);
  });
});

describe('completeManualI18nPrefix', () => {
  it('uses the hand-paid copy only for a parked card refund', () => {
    // Arrange: inputs are inline
    // Act
    const parkedCardRefund = completeManualI18nPrefix(parked('CardRefund'));
    const pendingCardRefund = completeManualI18nPrefix(parked('CardRefund', 'Pending'));
    const parkedPayNow = completeManualI18nPrefix(parked('PayNow'));
    // Assert
    expect(parkedCardRefund).toBe('withdrawals.completeManual.handPaid');
    expect(pendingCardRefund).toBe('withdrawals.completeManual');
    expect(parkedPayNow).toBe('withdrawals.completeManual');
  });

  it('every hand-paid key the dialog reads exists in all locales', async () => {
    for (const locale of ['en', 'zh', 'ms'] as const)
      for (const key of ['trigger', 'title', 'instructions', 'netLine', 'complete']) {
        // Arrange
        const id = `withdrawals.completeManual.handPaid.${key}`;
        // Act
        const text = messages(locale)(id, { net: 'x' });
        // Assert
        expect(text).not.toBe(id);
      }
  });
});

describe('withdrawalNet', () => {
  it('is amount minus the recorded fee (withdrawal 0ded0290)', () => {
    // Arrange: inputs are inline
    // Act
    const net = withdrawalNet(40, 1.6);
    // Assert
    expect(net).toBe(38.4);
  });

  it('matches zinc for a whole-cent fee', () => {
    // Arrange: inputs are inline
    // Act
    const net = withdrawalNet(100, 4);
    // Assert
    expect(net).toBe(96);
  });

  it('is null while the fee is unknown', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = withdrawalNet(40, null);
    const fromUndefined = withdrawalNet(40, undefined);
    // Assert
    expect(fromNull).toBeNull();
    expect(fromUndefined).toBeNull();
  });

  it('a disabled fee pays the full amount', () => {
    // Arrange: inputs are inline
    // Act
    const net = withdrawalNet(40, 0);
    // Assert
    expect(net).toBe(40);
  });
});

describe('refundProgress', () => {
  const now = new Date('2026-11-13T12:00:00Z');
  const slice = (over: Record<string, unknown> = {}) =>
    ({
      paymentIntentId: 'int_x',
      airwallexRefundId: 'rfd_x',
      amount: 10,
      status: 'Created',
      createdAt: '2026-11-10T18:20:33Z',
      settledAt: null,
      ...over,
    }) as Parameters<typeof refundProgress>[0];

  it('is requested while Airwallex has not been seen to accept it', () => {
    // Arrange: inputs are inline
    // Act
    const progress = refundProgress(slice(), now);
    // Assert
    expect(progress).toEqual({ stage: 'requested', daysWaiting: 2, slow: false });
  });

  it('is accepted when Airwallex says ACCEPTED (any case)', () => {
    // Arrange: inputs are inline
    // Act
    const stage = refundProgress(slice({ gatewayStatus: 'accepted' }), now).stage;
    // Assert
    expect(stage).toBe('accepted');
  });

  it('is accepted when an ARN exists even without a recorded status', () => {
    // Arrange: inputs are inline
    // Act
    const stage = refundProgress(slice({ acquirerReferenceNumber: '74107626314182034471314' }), now).stage;
    // Assert
    expect(stage).toBe('accepted');
  });

  it('RECEIVED is still only requested', () => {
    // Arrange: inputs are inline
    // Act
    const stage = refundProgress(slice({ gatewayStatus: 'RECEIVED' }), now).stage;
    // Assert
    expect(stage).toBe('requested');
  });

  it('flags slow only past the slowest refund we have seen', () => {
    // Arrange
    const at = (days: number) => new Date(Date.parse('2026-11-10T18:20:33Z') + days * 86400000 + 1000);
    // Act
    const onSlowestDay = refundProgress(slice(), at(REFUND_SLOW_DAYS)).slow;
    const pastSlowestDay = refundProgress(slice(), at(REFUND_SLOW_DAYS + 1)).slow;
    // Assert
    expect(onSlowestDay).toBe(false);
    expect(pastSlowestDay).toBe(true);
  });

  it('settled and failed are terminal with no waiting', () => {
    // Arrange: inputs are inline
    // Act
    const settled = refundProgress(slice({ status: 'Settled' }), now);
    const failedStage = refundProgress(slice({ status: 'Failed' }), now).stage;
    // Assert
    expect(settled).toEqual({
      stage: 'settled',
      daysWaiting: 0,
      slow: false,
    });
    expect(failedStage).toBe('failed');
  });

  it('never goes negative or NaN on a bad/future timestamp', () => {
    // Arrange: inputs are inline
    // Act
    const badTimestamp = refundProgress(slice({ createdAt: 'nope' }), now).daysWaiting;
    const futureTimestamp = refundProgress(slice({ createdAt: '2027-01-01T00:00:00Z' }), now).daysWaiting;
    // Assert
    expect(badTimestamp).toBe(0);
    expect(futureTimestamp).toBe(0);
  });
});
