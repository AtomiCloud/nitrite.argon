import { describe, expect, it } from 'vitest';
import { toOrder, toProfile } from './mappers';

const wire = {
  orderId: 'o1',
  status: 'AwaitingPayment',
  bookingIds: ['b1', 'b2'],
  lineCount: 2,
  total: '18.00',
  currency: 'SGD',
  expiresAt: '2026-12-19T06:37:55Z',
  qrCode: '0002010102',
  qrPageUrl: 'https://pay.example/qr',
  payee: { legalName: 'Tan Wei Ming', phone: '+6591234567' },
};

describe('toOrder', () => {
  it('reads an order waiting for payment', () => {
    // Arrange + Act
    const o = toOrder(wire);
    // Assert
    expect(o).toEqual({
      orderId: 'o1',
      status: 'AwaitingPayment',
      bookingIds: ['b1', 'b2'],
      lineCount: 2,
      total: '18.00',
      totalAmount: 18,
      currency: 'SGD',
      expiresAt: Date.parse('2026-12-19T06:37:55Z'),
      qrCode: '0002010102',
      qrPageUrl: 'https://pay.example/qr',
      payee: { legalName: 'Tan Wei Ming', phone: '+6591234567' },
    });
  });

  it('keeps no QR once the order is not waiting (it means nothing then)', () => {
    // Arrange + Act
    const o = toOrder({ ...wire, status: 'Paid' });
    // Assert
    expect(o?.qrCode).toBeNull();
    expect(o?.status).toBe('Paid');
  });

  it('keeps an unknown status as Unknown, never as paid', () => {
    // Arrange + Act
    const o = toOrder({ ...wire, status: 'Teleported' });
    // Assert
    expect(o?.status).toBe('Unknown');
  });

  it.each([null, undefined, {}, { status: 'Paid' }, { orderId: '' }])('is not an order: %j', body => {
    // Arrange: the table row is the arrangement
    // Act
    const o = toOrder(body as never);
    // Assert
    expect(o).toBeNull();
  });

  it('copes with a missing expiry, total and payee', () => {
    // Arrange + Act
    const o = toOrder({ orderId: 'o1', status: 'Expired' });
    // Assert
    expect(o).toMatchObject({ expiresAt: null, totalAmount: 0, payee: null, bookingIds: [], currency: 'SGD' });
  });
});

describe('toProfile', () => {
  it('reads a saved profile', () => {
    // Arrange + Act + Assert
    expect(toProfile({ legalName: 'Tan Wei Ming', phone: '+6591234567', masked: false })).toEqual({
      legalName: 'Tan Wei Ming',
      phone: '+6591234567',
    });
  });

  it('is nothing when a part is missing', () => {
    // Arrange + Act + Assert
    expect(toProfile({ legalName: 'Tan' })).toBeNull();
    expect(toProfile(null)).toBeNull();
  });
});
