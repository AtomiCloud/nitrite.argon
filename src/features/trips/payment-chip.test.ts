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

  it('shows what was paid and on which card once the charge is captured', () => {
    // Arrange
    const b = booking({ status: 'Completed', payment: { chargeState: 'Captured', amount: 10.8, cardLast4: '4242' } });
    // Act
    const chip = paymentChip(b, 'Active');
    // Assert
    expect(chip).toEqual({ kind: 'paid', tone: 'success', amount: 10.8, last4: '4242' });
  });

  it('still says paid (without amount or card) while zinc does not send the charge yet', () => {
    // Arrange / Act
    const chip = paymentChip(booking({ status: 'Completed' }), 'Active');
    // Assert
    expect(chip).toEqual({ kind: 'paid', tone: 'success', amount: undefined, last4: undefined });
  });

  it('shows nothing misleading when the capture was refused (the ticket was still delivered)', () => {
    // Arrange
    const b = booking({ status: 'Completed', payment: { chargeState: 'CaptureFailed' } });
    // Act / Assert
    expect(paymentChip(b, 'Active')).toBeNull();
  });

  it.each(['Cancelled', 'Refunded', 'Duplicate'])('%s was never charged', status => {
    // Arrange / Act
    const chip = paymentChip(booking({ status }), 'Active');
    // Assert
    expect(chip).toEqual({ kind: 'notCharged', tone: 'neutral' });
  });

  it('terminated: refund pending until zinc says it settled, then which card it went to', () => {
    // Arrange
    const pending = booking({ status: 'Terminated' });
    const stillPending = booking({ status: 'Terminated', payment: { refundStatus: 'Pending', cardLast4: '4242' } });
    const settled = booking({ status: 'Terminated', payment: { refundStatus: 'Settled', cardLast4: '4242' } });
    // Act / Assert
    expect(paymentChip(pending, 'Active')).toEqual({ kind: 'refundPending', tone: 'warning' });
    expect(paymentChip(stillPending, 'Active')).toEqual({ kind: 'refundPending', tone: 'warning' });
    expect(paymentChip(settled, 'Active')).toEqual({ kind: 'refundSent', tone: 'success', last4: '4242' });
  });

  it('has no payment chip for the other statuses', () => {
    // Arrange / Act / Assert
    expect(paymentChip(booking({ status: 'Recovering' }), 'Active')).toBeNull();
    expect(paymentChip(booking({ status: 'RequireManualIntervention' }), 'Active')).toBeNull();
    expect(paymentChip(booking({ status: null }), 'Active')).toBeNull();
  });
});
