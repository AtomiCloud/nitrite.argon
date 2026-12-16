import { describe, expect, it } from 'vitest';
import { brandLabel, cardExpiresBefore, expiryLabel, isOnFile } from './display';
import type { SavedCard } from './model';

const card = (status: SavedCard['status']): SavedCard => ({
  id: 'c',
  status,
  brand: 'visa',
  last4: '4242',
  expMonth: 1,
  expYear: 2031,
  invalidReason: null,
  canReactivate: false,
});

describe('brandLabel', () => {
  it.each([
    ['visa', 'Visa'],
    ['MASTERCARD', 'Mastercard'],
    ['american_express', 'American Express'],
    ['some_new-brand', 'Some New Brand'],
    ['', null],
    [null, null],
  ])('%j → %j', (input, expected) => {
    // Arrange: the table row is the arrangement
    // Act
    const label = brandLabel(input);
    // Assert
    expect(label).toBe(expected);
  });
});

describe('expiryLabel', () => {
  it('pads the month and shortens the year', () => {
    // Arrange: month 1, year 2031
    // Act
    const label = expiryLabel(1, 2031);
    // Assert
    expect(label).toBe('01/31');
  });

  it('is null without an expiry', () => {
    // Arrange: a pending card has no expiry yet
    // Act
    const label = expiryLabel(null, null);
    // Assert
    expect(label).toBeNull();
  });
});

describe('isOnFile', () => {
  it.each([
    ['Active', true],
    ['Invalid', true],
    ['Pending', false],
    ['Removed', false],
  ] as const)('%s → %s', (status, expected) => {
    // Arrange
    const c = card(status);
    // Act
    const onFile = isOnFile(c);
    // Assert
    expect(onFile).toBe(expected);
  });

  it('is false for no card', () => {
    // Arrange: no card at all
    // Act
    const onFile = isOnFile(null);
    // Assert
    expect(onFile).toBe(false);
  });
});

describe('cardExpiresBefore', () => {
  const trip = new Date(2027, 2, 11); // 11 Mar 2027

  it.each([
    ['expired months before the trip', { expMonth: 12, expYear: 2026 }, true],
    ['expired the month before the trip', { expMonth: 2, expYear: 2027 }, true],
    ['expires in the trip month (good through its end)', { expMonth: 3, expYear: 2027 }, false],
    ['expires after the trip', { expMonth: 1, expYear: 2028 }, false],
    ['no expiry on record is not treated as expired', { expMonth: null, expYear: null }, false],
  ])('%s', (_n, card, expected) => {
    // Arrange / Act
    const expired = cardExpiresBefore(card, trip);
    // Assert
    expect(expired).toBe(expected);
  });
});
