import { describe, expect, it } from 'vitest';
import {
  toCostSummary,
  toCreateBookingReq,
  toCreatePassengerReq,
  toPassengerSummary,
  toPriorityEligibility,
} from './mappers';

describe('toCostSummary', () => {
  it('maps every field the checkout reads, field by field', () => {
    // Arrange
    const res = {
      baseCost: 10,
      policyLines: [{ name: 'Peak', delta: 2 }],
      subtotal: 12,
      discounts: [{ name: 'Promo', description: 'ten off', type: 'Flat', amount: 1, matchDate: 'ignored' }],
      final: 11,
      quote: '11.00',
    };
    // Act
    const r = toCostSummary(res);
    // Assert
    expect(r).toEqual({
      baseCost: 10,
      policyLines: [{ name: 'Peak', delta: 2 }],
      subtotal: 12,
      discounts: [{ name: 'Promo', description: 'ten off', type: 'Flat', amount: 1 }],
      final: 11,
      quote: '11.00',
    });
  });

  it('normalizes missing lists and tokens from an old zinc', () => {
    // Arrange
    const res = {
      baseCost: 10,
      policyLines: [{ name: null, delta: 1 }],
      subtotal: 10,
      discounts: [{ amount: 3 }],
      final: 10,
    };
    // Act
    const r = toCostSummary(res);
    const bare = toCostSummary({ baseCost: 1, subtotal: 1, final: 1 });
    // Assert
    expect(r.quote).toBeNull();
    expect(r.policyLines).toEqual([{ name: '', delta: 1 }]);
    expect(r.discounts).toEqual([{ name: null, description: null, type: null, amount: 3 }]);
    expect(bare).toMatchObject({ policyLines: [], discounts: [], quote: null });
  });
});

describe('toPriorityEligibility', () => {
  it('maps a capped, paid eligibility', () => {
    // Arrange
    const res = { eligible: true, fee: 2.5, free: false, slotCap: 5, slotsLeft: 2, policyName: 'ignored' };
    // Act
    const r = toPriorityEligibility(res);
    // Assert
    expect(r).toEqual({ eligible: true, fee: 2.5, free: false, slotCap: 5, slotsLeft: 2 });
  });

  it('treats missing optional fields as not free, uncapped and fee-less', () => {
    // Arrange
    const res = { eligible: true };
    // Act
    const r = toPriorityEligibility(res);
    // Assert
    expect(r).toEqual({ eligible: true, fee: null, free: false, slotCap: null, slotsLeft: null });
  });
});

describe('toPassengerSummary', () => {
  it('maps a saved passenger', () => {
    // Arrange
    const res = {
      id: 'p1',
      userId: 'u',
      fullName: 'Tan',
      gender: 'M',
      passportNumber: 'K1',
      passportExpiry: '05-01-2030',
    };
    // Act
    const r = toPassengerSummary(res);
    // Assert
    expect(r).toEqual({ id: 'p1', fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: '05-01-2030' });
  });

  it('defaults absent text to empty and a missing expiry to null', () => {
    // Arrange
    const res = { id: 'p2' };
    // Act
    const r = toPassengerSummary(res);
    // Assert
    expect(r).toEqual({ id: 'p2', fullName: '', gender: '', passportNumber: '', passportExpiry: null });
  });
});

describe('request mappers', () => {
  const passenger = { fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: '05-01-2030' };

  it('maps passenger details to the create-passenger request', () => {
    // Arrange: passenger above
    // Act
    const r = toCreatePassengerReq(passenger);
    // Assert
    expect(r).toEqual(passenger);
  });

  it('maps a purchase order to the create-booking request', () => {
    // Arrange
    const order = { date: '11-03-2027', time: '08:30:00', direction: 'WToJ', expectedCost: '12.00', passenger };
    // Act
    const r = toCreateBookingReq(order);
    // Assert
    expect(r).toEqual({
      date: '11-03-2027',
      time: '08:30:00',
      direction: 'WToJ',
      expectedCost: '12.00',
      passenger,
    });
  });

  it('names the card on the wire only for a card booking, never for the wallet', () => {
    // Arrange
    const order = { date: '11-03-2027', time: '08:30:00', direction: 'WToJ', expectedCost: '12.00', passenger };
    // Act
    const card = toCreateBookingReq({ ...order, paymentMethod: 'card' });
    const wallet = toCreateBookingReq(order);
    // Assert
    expect(card.paymentMethod).toBe('card');
    expect('paymentMethod' in wallet).toBe(false);
  });
});
