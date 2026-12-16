import { describe, expect, it } from 'vitest';
import type { Booking } from './model';
import { isCardBooking, paymentChip, type ViewerCard } from './payment-chip';

const booking = (over: Partial<Booking> = {}): Booking => ({
  id: 'b1',
  passenger: {},
  createdAt: '2027-03-01T00:00:00Z',
  priority: false,
  paymentMethod: 'card',
  status: 'Pending',
  ...over,
});

describe('isCardBooking', () => {
  it.each([
    ['card', true],
    ['Card', true],
    ['wallet', false],
    [null, false],
    [undefined, false],
  ])('%s', (method, expected) => {
    // Arrange / Act
    const r = isCardBooking({ paymentMethod: method });
    // Assert
    expect(r).toBe(expected);
  });
});

describe('paymentChip', () => {
  it('has no chip for a wallet booking, whatever its status', () => {
    // Arrange
    const wallet = booking({ paymentMethod: 'wallet', status: 'Completed' });
    const unknown = booking({ paymentMethod: undefined });
    // Act / Assert
    expect(paymentChip(wallet, 'Active')).toBeNull();
    expect(paymentChip(unknown, 'Active')).toBeNull();
  });

  it('shows "waiting, not charged yet" for a queued booking with an Active (or still confirming, or unknown) card', () => {
    // Arrange
    const cards: ViewerCard[] = ['Active', 'Pending', 'Unknown', null];
    // Act
    const chips = cards.map(c => paymentChip(booking(), c));
    // Assert
    for (const chip of chips) expect(chip).toEqual({ kind: 'waiting', tone: 'info' });
  });

  it.each<ViewerCard>(['Invalid', 'Removed', 'None'])(
    'pauses a queued booking when the card is %s and sends the customer to /payment-methods',
    card => {
      // Arrange / Act
      const chip = paymentChip(booking(), card);
      // Assert
      expect(chip).toEqual({ kind: 'paused', tone: 'warning', href: '/payment-methods' });
    },
  );

  it('says the seat is found while buying', () => {
    // Arrange / Act
    const chip = paymentChip(booking({ status: 'Buying' }), 'Active');
    // Assert
    expect(chip).toEqual({ kind: 'buying', tone: 'info' });
  });

  it('says nothing about money on a completed booking: zinc returns no capture state, so never "Paid"', () => {
    // Arrange: a completed card booking exactly as real zinc sends it (status + paymentMethod only)
    const b = booking({ status: 'Completed' });
    // Act
    const chip = paymentChip(b, 'Active');
    // Assert
    expect(chip).toEqual({ kind: 'card', tone: 'neutral' });
    expect(chip?.kind).not.toBe('paid');
  });

  it('ignores an invented payment object: a "captured" or "failed" claim on the booking changes nothing', () => {
    // Arrange: the shape the old mock invented; real zinc never sends it
    const captured = { ...booking({ status: 'Completed' }), payment: { chargeState: 'Captured', amount: 10.8 } };
    const failed = { ...booking({ status: 'Completed' }), payment: { chargeState: 'CaptureFailed' } };
    // Act / Assert
    expect(paymentChip(captured as Booking, 'Active')).toEqual({ kind: 'card', tone: 'neutral' });
    expect(paymentChip(failed as Booking, 'Active')).toEqual({ kind: 'card', tone: 'neutral' });
  });

  it('a cancelled booking was never charged (zinc only cancels a queued booking and voids the hold)', () => {
    // Arrange / Act
    const chip = paymentChip(booking({ status: 'Cancelled' }), 'Active');
    // Assert
    expect(chip).toEqual({ kind: 'notCharged', tone: 'neutral' });
  });

  it.each(['Terminated', 'Refunded', 'Duplicate'])(
    '%s: a neutral card chip, never "Refund pending" or "Not charged" (zinc sends no refund or charge state)',
    status => {
      // Arrange
      const withRefund = { ...booking({ status }), payment: { refundStatus: 'Pending' } };
      // Act
      const chip = paymentChip(booking({ status }), 'Active');
      // Assert
      expect(chip).toEqual({ kind: 'card', tone: 'neutral' });
      expect(paymentChip(withRefund as Booking, 'Active')).toEqual({ kind: 'card', tone: 'neutral' });
    },
  );

  it('has no payment chip for the other statuses', () => {
    // Arrange / Act / Assert
    expect(paymentChip(booking({ status: 'Recovering' }), 'Active')).toBeNull();
    expect(paymentChip(booking({ status: 'RequireManualIntervention' }), 'Active')).toBeNull();
    expect(paymentChip(booking({ status: null }), 'Active')).toBeNull();
  });
});
