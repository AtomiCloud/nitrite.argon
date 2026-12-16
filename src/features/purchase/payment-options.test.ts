import { describe, expect, it } from 'vitest';
import { paymentOptions } from './payment-options';

const on = { card: true, cardBookings: true, walletPurchase: true };
const cardOnly = { card: true, cardBookings: true, walletPurchase: false };
const allOff = { card: false, cardBookings: false, walletPurchase: false };

describe('paymentOptions', () => {
  it.each([
    ['card-only fork: card is the only option', cardOnly, false, true, { card: true, wallet: false, initial: 'card' }],
    ['wallet still on: both, card first', on, false, true, { card: true, wallet: true, initial: 'card' }],
    [
      'card flag on but bookings off: no card',
      { ...cardOnly, cardBookings: false },
      false,
      true,
      { card: false, wallet: false, initial: null },
    ],
    [
      'card feature off: no card',
      { ...on, card: false },
      false,
      true,
      { card: false, wallet: true, initial: 'wallet' },
    ],
    ['everything off for a customer: nothing', allOff, false, true, { card: false, wallet: false, initial: null }],
    [
      'admin with everything off keeps the wallet (assisted purchase)',
      allOff,
      true,
      true,
      { card: false, wallet: true, initial: 'wallet' },
    ],
    [
      'admin buying for someone else: wallet only, never their own card',
      cardOnly,
      true,
      false,
      { card: false, wallet: true, initial: 'wallet' },
    ],
    [
      'admin buying for self, card-only: card only',
      cardOnly,
      true,
      true,
      { card: true, wallet: false, initial: 'card' },
    ],
    [
      'customer for someone else (zinc refuses later): no card',
      cardOnly,
      false,
      false,
      { card: false, wallet: false, initial: null },
    ],
  ])('%s', (_n, features, isAdmin, forSelf, expected) => {
    // Arrange / Act
    const options = paymentOptions({ features, isAdmin, forSelf });
    // Assert
    expect(options).toEqual(expected);
  });
});
