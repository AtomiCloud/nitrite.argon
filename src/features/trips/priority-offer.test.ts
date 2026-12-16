import { describe, expect, it } from 'vitest';
import { canOfferPriority } from './priority-offer';

const paid = { eligible: true, free: false } as const;
const free = { eligible: true, free: true } as const;

describe('canOfferPriority', () => {
  it('flag on: a paid boost is offered (unchanged)', () => {
    expect(canOfferPriority(paid, { walletPurchase: true, isAdmin: false })).toBe(true);
  });

  it('flag off: a paid boost is not offered to a customer', () => {
    expect(canOfferPriority(paid, { walletPurchase: false, isAdmin: false })).toBe(false);
  });

  it('flag off: an unspecified fee flag counts as paid and is hidden', () => {
    expect(canOfferPriority({ eligible: true, free: undefined }, { walletPurchase: false, isAdmin: false })).toBe(
      false,
    );
  });

  it('flag off: a free boost is still offered', () => {
    expect(canOfferPriority(free, { walletPurchase: false, isAdmin: false })).toBe(true);
  });

  it('flag off: a paid boost on a CARD booking is still offered (zinc charges it to the card)', () => {
    expect(canOfferPriority(paid, { walletPurchase: false, isAdmin: false, paymentMethod: 'card' })).toBe(true);
    expect(canOfferPriority(paid, { walletPurchase: false, isAdmin: false, paymentMethod: 'Card' })).toBe(true);
  });

  it('flag off: a paid boost on a wallet booking, or one with no recorded method, stays hidden', () => {
    expect(canOfferPriority(paid, { walletPurchase: false, isAdmin: false, paymentMethod: 'wallet' })).toBe(false);
    expect(canOfferPriority(paid, { walletPurchase: false, isAdmin: false, paymentMethod: null })).toBe(false);
  });

  it('flag off: the admin tool is still offered', () => {
    expect(canOfferPriority(paid, { walletPurchase: false, isAdmin: true })).toBe(true);
    expect(canOfferPriority(free, { walletPurchase: false, isAdmin: true })).toBe(true);
  });

  it('an ineligible booking is never offered, even a card one', () => {
    expect(
      canOfferPriority(
        { eligible: false, free: false },
        { walletPurchase: false, isAdmin: false, paymentMethod: 'card' },
      ),
    ).toBe(false);
  });

  it('an ineligible booking is never offered', () => {
    expect(canOfferPriority({ eligible: false, free: true }, { walletPurchase: true, isAdmin: true })).toBe(false);
  });
});
