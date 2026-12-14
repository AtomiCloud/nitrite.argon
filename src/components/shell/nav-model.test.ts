import { describe, expect, it } from 'vitest';
import type { ViewerState } from '@/lib/auth/viewer';
import { NO_FEATURES, type PaymentFeatures } from '@/features/cards/model';
import { navModel } from './nav-model';

const viewer = {
  status: 'ready',
  session: { userId: 'u-1', roles: [], name: 'a', email: 'a@example.com', picture: null, accessToken: 't' },
  user: { principal: { id: 'u-1', username: 'a' }, wallet: { id: 'w-1', usable: 12.5 } },
} as unknown as ViewerState;

const withFlags = (f: Partial<PaymentFeatures>): PaymentFeatures => ({ ...NO_FEATURES, ...f });
const hrefs = (links: { href: string }[]) => links.map(l => l.href.split('?')[0]);

describe('navModel payment flags', () => {
  it('shows no wallet, balance or withdrawals when every payment feature is off', () => {
    // Arrange
    const features = NO_FEATURES;
    // Act
    const nav = navModel(viewer, features);
    // Assert
    expect(hrefs(nav.primary)).toEqual(['/schedules', '/bookings']);
    expect(nav.balance).toBeNull();
    expect(hrefs(nav.account)).not.toContain('/withdrawals');
    expect(hrefs(nav.account)).not.toContain('/payment-methods');
  });

  it.each([['walletTopUp'], ['walletWithdrawal'], ['walletPurchase']] as const)(
    'shows the wallet and balance while %s is on',
    flag => {
      // Arrange
      const features = withFlags({ [flag]: true });
      // Act
      const nav = navModel(viewer, features);
      // Assert
      expect(nav.primary.find(l => l.id === 'wallet')?.href).toBe('/wallets/w-1');
      expect(nav.balance).toBe(12.5);
    },
  );

  it('lists Withdrawals only when withdrawals are on', () => {
    // Arrange
    const on = withFlags({ walletWithdrawal: true });
    const off = withFlags({ walletTopUp: true });
    // Act
    const withLink = navModel(viewer, on);
    const without = navModel(viewer, off);
    // Assert
    expect(hrefs(withLink.account)).toContain('/withdrawals');
    expect(hrefs(without.account)).not.toContain('/withdrawals');
  });

  it('lists Payment methods only when cards are on, ahead of Profile', () => {
    // Arrange
    const features = withFlags({ card: true });
    // Act
    const nav = navModel(viewer, features);
    // Assert
    const list = hrefs(nav.account);
    expect(list).toContain('/payment-methods');
    expect(list.indexOf('/payment-methods')).toBeLessThan(list.indexOf('/profile'));
  });
});
