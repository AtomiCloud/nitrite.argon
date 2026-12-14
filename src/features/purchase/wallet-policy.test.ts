import { describe, expect, it } from 'vitest';
import { canPayFromWallet } from './wallet-policy';

describe('canPayFromWallet (ARGON-R9-03)', () => {
  it.each([
    ['a customer with the flag on', true, false, true],
    ['a customer with the flag off', false, false, false],
    ['an admin with the flag off (assisted purchase)', false, true, true],
    ['an admin with the flag on', true, true, true],
  ])('%s', (_n, walletPurchase, isAdmin, expected) => {
    // Arrange
    const features = { walletPurchase };
    // Act
    const allowed = canPayFromWallet(features, isAdmin);
    // Assert
    expect(allowed).toBe(expected);
  });
});
