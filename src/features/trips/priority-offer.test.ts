import { describe, expect, it } from 'vitest';
import { canOfferPriority } from './priority-offer';

const paid = { eligible: true, free: false } as const;
const free = { eligible: true, free: true } as const;

describe('canOfferPriority', () => {
  const self = { isAdmin: false, forSelf: true } as const;
  const adminSelf = { isAdmin: true, forSelf: true } as const;
  const adminOther = { isAdmin: true, forSelf: false } as const;

  it('a free boost is always offered (no money moves)', () => {
    expect(canOfferPriority(free, self)).toBe(true);
    expect(canOfferPriority(free, adminSelf)).toBe(true);
    expect(canOfferPriority(free, adminOther)).toBe(true);
  });

  it('a paid boost on a CARD booking is offered (zinc charges it to the card)', () => {
    expect(canOfferPriority(paid, { ...self, paymentMethod: 'card' })).toBe(true);
    expect(canOfferPriority(paid, { ...self, paymentMethod: 'Card' })).toBe(true);
    expect(canOfferPriority(paid, { ...adminOther, paymentMethod: 'card' })).toBe(true);
  });

  it('a paid boost on a WALLET booking (or no recorded method) is never offered to its owner', () => {
    for (const paymentMethod of ['wallet', null, undefined]) {
      expect(canOfferPriority(paid, { ...self, paymentMethod })).toBe(false);
      expect(canOfferPriority(paid, { ...adminSelf, paymentMethod })).toBe(false);
    }
  });

  it('an unspecified fee flag counts as paid', () => {
    expect(canOfferPriority({ eligible: true, free: undefined }, { ...self, paymentMethod: 'wallet' })).toBe(false);
  });

  it("an admin keeps the assisted paid boost on SOMEONE ELSE's wallet booking", () => {
    expect(canOfferPriority(paid, { ...adminOther, paymentMethod: 'wallet' })).toBe(true);
  });

  it('a customer never gets the paid wallet boost, even on another booking', () => {
    expect(canOfferPriority(paid, { isAdmin: false, forSelf: false, paymentMethod: 'wallet' })).toBe(false);
  });

  it('an ineligible booking is never offered, even a card one', () => {
    expect(
      canOfferPriority({ eligible: false, free: false }, { isAdmin: false, forSelf: true, paymentMethod: 'card' }),
    ).toBe(false);
  });

  it('an ineligible booking is never offered', () => {
    expect(canOfferPriority({ eligible: false, free: true }, { isAdmin: true, forSelf: false })).toBe(false);
  });
});
