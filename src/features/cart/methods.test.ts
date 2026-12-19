import { describe, expect, it } from 'vitest';
import { cartMethods, cartVisible, effectiveCartMethod } from './methods';

const f = { card: true, cardBookings: true, multiTripSubmit: true, payNowBookings: false };

describe('cartMethods', () => {
  it('offers the card when zinc accepts several trips by card', () => {
    // Arrange: the flags are the arrangement
    // Act
    const m = cartMethods(f);
    // Assert
    expect(m).toEqual({ card: true, paynow: false, initial: 'card' });
  });

  it('keeps PayNow hidden until zinc says payNowBookings', () => {
    // Arrange
    const off = cartMethods(f);
    // Act
    const on = cartMethods({ ...f, payNowBookings: true });
    // Assert
    expect(off.paynow).toBe(false);
    expect(on).toEqual({ card: true, paynow: true, initial: 'card' });
  });

  it('offers nothing (no cart) while the multi-trip flag is off', () => {
    // Arrange
    const flags = { ...f, multiTripSubmit: false, payNowBookings: true };
    // Act
    const m = cartMethods(flags);
    // Assert
    expect(m).toEqual({ card: false, paynow: false, initial: null });
    expect(cartVisible(flags)).toBe(false);
  });

  it('falls back to PayNow when the card gates are off', () => {
    // Arrange
    const flags = { ...f, cardBookings: false, payNowBookings: true };
    // Act
    const m = cartMethods(flags);
    // Assert
    expect(m).toEqual({ card: false, paynow: true, initial: 'paynow' });
  });
});

describe('effectiveCartMethod', () => {
  const both = { card: true, paynow: true, initial: 'card' as const };

  it('keeps the pick while it is allowed', () => {
    // Arrange + Act + Assert
    expect(effectiveCartMethod('paynow', both)).toBe('paynow');
  });

  it('moves to the first allowed method when the pick was switched off, and to null when none is left', () => {
    // Arrange
    const cardOnly = { card: true, paynow: false, initial: 'card' as const };
    // Act + Assert
    expect(effectiveCartMethod('paynow', cardOnly)).toBe('card');
    expect(effectiveCartMethod('card', { card: false, paynow: false, initial: null })).toBeNull();
  });
});
