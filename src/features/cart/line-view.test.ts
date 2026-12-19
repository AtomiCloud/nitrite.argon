import { describe, expect, it } from 'vitest';
import { cartSignature, latestTrip, problemKey } from './line-view';
import type { CartLine } from './model';

const l = (date: string, over: Partial<CartLine> = {}): CartLine => ({
  id: date,
  date,
  time: '08:30:00',
  direction: 'WToJ',
  passenger: { fullName: 'T', gender: 'M', passportNumber: 'K1', passportExpiry: '14-08-2031' },
  priority: false,
  canBoost: false,
  ...over,
});

describe('line view helpers', () => {
  it('names a known problem and gives an unknown one the general line', () => {
    // Arrange + Act + Assert
    expect(problemKey('past_cutoff')).toBe('past_cutoff');
    expect(problemKey('something_new')).toBe('other');
  });

  it('finds the latest travel date in the cart', () => {
    // Arrange
    const lines = [l('11-03-2027'), l('01-04-2027'), l('20-03-2027')];
    // Act
    const last = latestTrip(lines);
    // Assert
    expect(last).toEqual(new Date(2027, 3, 1));
    expect(latestTrip([])).toBeNull();
  });

  it('changes the signature when anything the price depends on changes', () => {
    // Arrange
    const base = cartSignature([l('11-03-2027')]);
    // Act + Assert
    expect(cartSignature([l('11-03-2027')])).toBe(base);
    expect(cartSignature([l('11-03-2027', { priority: true })])).not.toBe(base);
    expect(cartSignature([l('11-03-2027', { time: '10:00:00' })])).not.toBe(base);
  });
});
