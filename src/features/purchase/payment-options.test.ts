import { describe, expect, it } from 'vitest';
import { effectiveMethod, paymentOptions } from './payment-options';

const on = { card: true, cardBookings: true, walletPurchase: true };
const cardOnly = { card: true, cardBookings: true, walletPurchase: false };
const allOff = { card: false, cardBookings: false, walletPurchase: false };

describe('paymentOptions', () => {
  it.each([
    ['card-only fork: card is the only option', cardOnly, false, true, { card: true, wallet: false, initial: 'card' }],
    [
      'zinc wallet-purchase flag on: still card only (never a wallet at Buy)',
      on,
      false,
      true,
      { card: true, wallet: false, initial: 'card' },
    ],
    [
      'card flag on but bookings off: no card',
      { ...cardOnly, cardBookings: false },
      false,
      true,
      { card: false, wallet: false, initial: null },
    ],
    [
      'card feature off, wallet flag on: nothing (no wallet fallback)',
      { ...on, card: false },
      false,
      true,
      { card: false, wallet: false, initial: null },
    ],
    ['everything off for a customer: nothing', allOff, false, true, { card: false, wallet: false, initial: null }],
    [
      'admin buying for self with card bookings off: nothing, never the wallet',
      { ...cardOnly, cardBookings: false },
      true,
      true,
      { card: false, wallet: false, initial: null },
    ],
    [
      'admin buying for self with everything off: nothing, never the wallet',
      allOff,
      true,
      true,
      { card: false, wallet: false, initial: null },
    ],
    [
      'admin buying for self, wallet flag on: card only',
      on,
      true,
      true,
      { card: true, wallet: false, initial: 'card' },
    ],
    [
      'admin buying for someone else: wallet only (assisted purchase), never their own card',
      cardOnly,
      true,
      false,
      { card: false, wallet: true, initial: 'wallet' },
    ],
    [
      'admin buying for someone else with everything off: wallet (assisted purchase)',
      allOff,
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
      'customer for someone else (zinc refuses later): nothing',
      on,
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

describe('effectiveMethod', () => {
  const both = { card: true, wallet: true, initial: 'card' as const };
  const cardOnly = { card: true, wallet: false, initial: 'card' as const };
  const none = { card: false, wallet: false, initial: null };

  it.each([
    ['keeps a pick the options still allow', 'wallet', both, 'wallet'],
    ['falls back to the first choice when the pick is no longer allowed', 'wallet', cardOnly, 'card'],
    ['falls back to nothing when every method is switched off', 'card', none, null],
    ['starts from the first choice when nothing was picked', null, cardOnly, 'card'],
  ] as const)('%s', (_n, picked, options, expected) => {
    // Arrange / Act
    const method = effectiveMethod(picked, options);
    // Assert
    expect(method).toBe(expected);
  });
});
