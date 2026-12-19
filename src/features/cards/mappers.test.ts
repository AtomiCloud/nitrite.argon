import { describe, expect, it } from 'vitest';
import { toCardSetup, toCardStatus, toPaymentFeatures, toSavedCard } from './mappers';
import { NO_FEATURES } from './model';

describe('toPaymentFeatures', () => {
  it('maps zinc’s flag names to the feature model', () => {
    // Arrange
    const wire = {
      cardEnabled: true,
      walletTopUp: false,
      walletWithdrawal: true,
      walletPurchase: false,
      cardBookings: true,
    };
    // Act
    const features = toPaymentFeatures(wire);
    // Assert
    expect(features).toEqual({
      card: true,
      cardBookings: true,
      walletTopUp: false,
      walletWithdrawal: true,
      walletPurchase: false,
      multiTripSubmit: false,
      maxLinesPerSubmit: 0,
      payNowBookings: false,
      multiSlot: false,
      partyTogether: false,
      maxSlotsPerLine: 0,
    });
  });

  it('reads the several-times flags: party needs multiSlot, the limit needs room for an extra time', () => {
    // Arrange
    const on = { multiSlot: true, partyTogether: true, maxSlotsPerLine: 3 };
    const partyOnly = { multiSlot: false, partyTogether: true, maxSlotsPerLine: 3 };
    const noRoom = { multiSlot: true, partyTogether: true, maxSlotsPerLine: 1 };
    const huge = { multiSlot: true, maxSlotsPerLine: 99 };
    // Act + Assert
    expect(toPaymentFeatures(on)).toMatchObject({ multiSlot: true, partyTogether: true, maxSlotsPerLine: 3 });
    expect(toPaymentFeatures(partyOnly)).toMatchObject({ multiSlot: false, partyTogether: false, maxSlotsPerLine: 0 });
    expect(toPaymentFeatures(noRoom)).toMatchObject({ multiSlot: false, partyTogether: false, maxSlotsPerLine: 0 });
    expect(toPaymentFeatures(huge)).toMatchObject({ multiSlot: true, partyTogether: false, maxSlotsPerLine: 5 });
  });

  it('reads the multi-trip and PayNow flags (the cart), the limit only while the cart is on', () => {
    // Arrange
    const on = {
      cardEnabled: true,
      cardBookings: true,
      multiTripSubmit: true,
      maxLinesPerSubmit: 6,
      payNowBookings: true,
    };
    const off = { cardEnabled: true, cardBookings: true, multiTripSubmit: false, maxLinesPerSubmit: 6 };
    // Act
    const a = toPaymentFeatures(on);
    const b = toPaymentFeatures(off);
    const c = toPaymentFeatures({ multiTripSubmit: true, maxLinesPerSubmit: 99 });
    // Assert
    expect(a).toMatchObject({ multiTripSubmit: true, maxLinesPerSubmit: 6, payNowBookings: true });
    expect(b).toMatchObject({ multiTripSubmit: false, maxLinesPerSubmit: 0, payNowBookings: false });
    expect(c.maxLinesPerSubmit).toBe(10);
  });

  it('treats a missing flag as off (an older zinc without cardBookings)', () => {
    // Arrange
    const wire = { cardEnabled: true, walletTopUp: true, walletWithdrawal: true, walletPurchase: true };
    // Act
    const features = toPaymentFeatures(wire);
    // Assert
    expect(features.cardBookings).toBe(false);
  });

  it('is all off for an empty answer', () => {
    // Arrange: nothing
    // Act
    const features = toPaymentFeatures({});
    // Assert
    expect(features).toEqual(NO_FEATURES);
  });
});

describe('toSavedCard', () => {
  it('maps a declined card with its reason and the used-up reactivation', () => {
    // Arrange
    const wire = {
      id: 'c1',
      status: 'Invalid',
      brand: 'visa',
      last4: '0002',
      expMonth: 12,
      expYear: 2029,
      invalidReason: 'issuer_declined',
      canReactivate: false,
    };
    // Act
    const card = toSavedCard(wire);
    // Assert
    expect(card).toEqual({
      id: 'c1',
      status: 'Invalid',
      brand: 'visa',
      last4: '0002',
      expMonth: 12,
      expYear: 2029,
      invalidReason: 'issuer_declined',
      canReactivate: false,
    });
  });

  it('drops a blank reason and reads an unknown status as Unknown', () => {
    // Arrange
    const wire = { id: 'c2', status: 'Weird', invalidReason: '  ' };
    // Act
    const card = toSavedCard(wire);
    // Assert
    expect(card.status).toBe('Unknown');
    expect(card.invalidReason).toBeNull();
    expect(toCardStatus(undefined)).toBe('Unknown');
  });
});

describe('toCardSetup', () => {
  it('carries what the hosted page needs and ignores the setup_ref zinc owns', () => {
    // Arrange
    const wire = {
      setupId: 's1',
      customerId: 'cus_1',
      intentId: 'int_1',
      clientSecret: 'secret',
      currency: 'SGD',
      countryCode: 'SG',
      setupRef: 'ref-1',
    };
    // Act
    const setup = toCardSetup(wire);
    // Assert
    expect(setup).toEqual({
      setupId: 's1',
      customerId: 'cus_1',
      intentId: 'int_1',
      clientSecret: 'secret',
      currency: 'SGD',
      countryCode: 'SG',
    });
  });
});
