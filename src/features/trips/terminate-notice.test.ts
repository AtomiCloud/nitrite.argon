import { describe, expect, it } from 'vitest';
import { feeNoticeKey } from './terminate-notice';

describe('feeNoticeKey', () => {
  it('promises the card refund only for a captured card payment', () => {
    // Arrange / Act / Assert
    expect(feeNoticeKey({ paymentMethod: 'card', paymentState: 'Captured' })).toBe('feeNoticeCard');
    expect(feeNoticeKey({ paymentMethod: 'Card', paymentState: 'captured' })).toBe('feeNoticeCard');
  });

  it.each(['Authorized', 'CaptureFailed', 'Voided', null, undefined, 'Mystery'])(
    'promises nothing for a card booking whose payment is %s',
    paymentState => {
      // Arrange / Act / Assert
      expect(feeNoticeKey({ paymentMethod: 'card', paymentState })).toBe('feeNoticeCardNeutral');
    },
  );

  it('keeps the wallet copy for a wallet booking, whatever a payment field says', () => {
    // Arrange / Act / Assert
    expect(feeNoticeKey({ paymentMethod: 'wallet', paymentState: 'Captured' })).toBe('feeNotice');
    expect(feeNoticeKey({ paymentMethod: null })).toBe('feeNotice');
  });
});
