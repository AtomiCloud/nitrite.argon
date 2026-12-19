import { describe, expect, it } from 'vitest';
import { effectiveMethod, paymentOptions } from './payment-options';

const on = { card: true, cardBookings: true, walletPurchase: true, payNowBookings: false };
const cardOnly = { card: true, cardBookings: true, walletPurchase: false, payNowBookings: false };
const allOff = { card: false, cardBookings: false, walletPurchase: false, payNowBookings: false };

describe('paymentOptions', () => {
  it.each([
    [
      'card-only fork: card is the only option',
      cardOnly,
      false,
      true,
      { card: true, wallet: false, paynow: false, initial: 'card' },
    ],
    [
      'wallet still on: both, card first',
      on,
      false,
      true,
      { card: true, wallet: true, paynow: false, initial: 'card' },
    ],
    [
      'card flag on but bookings off: no card',
      { ...cardOnly, cardBookings: false },
      false,
      true,
      { card: false, wallet: false, paynow: false, initial: null },
    ],
    [
      'card feature off: no card',
      { ...on, card: false },
      false,
      true,
      { card: false, wallet: true, paynow: false, initial: 'wallet' },
    ],
    [
      'everything off for a customer: nothing',
      allOff,
      false,
      true,
      { card: false, wallet: false, paynow: false, initial: null },
    ],
    [
      'admin with everything off keeps the wallet (assisted purchase)',
      allOff,
      true,
      true,
      { card: false, wallet: true, paynow: false, initial: 'wallet' },
    ],
    [
      'admin buying for someone else: wallet only, never their own card',
      cardOnly,
      true,
      false,
      { card: false, wallet: true, paynow: false, initial: 'wallet' },
    ],
    [
      'admin buying for self, card-only: card only',
      cardOnly,
      true,
      true,
      { card: true, wallet: false, paynow: false, initial: 'card' },
    ],
    [
      'PayNow on: offered next to the card, for the buyer\x27s own booking',
      { ...cardOnly, payNowBookings: true },
      false,
      true,
      { card: true, wallet: false, paynow: true, initial: 'card' },
    ],
    [
      'PayNow alone when the card is off',
      { ...allOff, payNowBookings: true },
      false,
      true,
      { card: false, wallet: false, paynow: true, initial: 'paynow' },
    ],
    [
      'PayNow is never offered for someone else\x27s booking (refunds go to the buyer)',
      { ...cardOnly, payNowBookings: true },
      true,
      false,
      { card: false, wallet: true, paynow: false, initial: 'wallet' },
    ],
    [
      'customer for someone else (zinc refuses later): no card',
      cardOnly,
      false,
      false,
      { card: false, wallet: false, paynow: false, initial: null },
    ],
  ])('%s', (_n, features, isAdmin, forSelf, expected) => {
    // Arrange / Act
    const options = paymentOptions({ features, isAdmin, forSelf });
    // Assert
    expect(options).toEqual(expected);
  });
});

describe('effectiveMethod', () => {
  const both = { card: true, wallet: true, paynow: false, initial: 'card' as const };
  const cardOnly = { card: true, wallet: false, paynow: false, initial: 'card' as const };
  const none = { card: false, wallet: false, paynow: false, initial: null };

  it.each([
    ['keeps a pick the options still allow', 'wallet', both, 'wallet'],
    ['falls back to the first choice when the pick is no longer allowed', 'wallet', cardOnly, 'card'],
    ['falls back to nothing when every method is switched off', 'card', none, null],
    ['starts from the first choice when nothing was picked', null, cardOnly, 'card'],
    ['keeps a PayNow pick the options still allow', 'paynow', { ...both, paynow: true }, 'paynow'],
    ['drops a PayNow pick once zinc switches it off', 'paynow', both, 'card'],
  ] as const)('%s', (_n, picked, options, expected) => {
    // Arrange / Act
    const method = effectiveMethod(picked, options);
    // Assert
    expect(method).toBe(expected);
  });
});
