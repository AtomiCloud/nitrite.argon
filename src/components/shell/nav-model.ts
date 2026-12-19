import type { ViewerState } from '@/lib/auth/viewer';
import { walletVisible, type PaymentFeatures } from '@/features/cards/model';
import { cartMethods } from '@/features/cart/methods';

/**
 * Serializable nav for the header, the mobile tab bar and the account sheet.
 * Built on the server from the viewer so links are role-correct (argon's
 * account.svelte). Hiding links is presentation only: every admin/owner page
 * guards itself with requireAdmin()/requireOwner().
 *
 * Non-admin users see their own records via ?userId=<id> (argon behaviour);
 * admins see everyone's.
 */
export interface NavLink {
  /** stable id for the few links other shell parts look up (the balance chip finds the wallet link) */
  id?: 'wallet' | 'cart';
  /** the cart link: whose browser cart the count badge reads */
  cartUserId?: string;
  href: string;
  /** key under the `shell` or `account` catalog namespace */
  label: { ns: 'shell' | 'account'; key: string };
  icon: NavIcon;
  /** extra path prefixes that mark this link current (e.g. checkout under Book) */
  match?: string[];
  /** path prefixes that must NOT mark it current */
  exclude?: string[];
}

export type NavIcon =
  | 'book'
  | 'trips'
  | 'wallet'
  | 'cart'
  | 'account'
  | 'passengers'
  | 'withdrawals'
  | 'transactions'
  | 'profile'
  | 'costs'
  | 'discounts'
  | 'fees'
  | 'stats'
  | 'analysis'
  | 'pnl'
  | 'wallets'
  | 'paymentMethods'
  | 'users'
  | 'piiLog'
  | 'partners'
  | 'invoices';

export interface NavModel {
  signedIn: boolean;
  registered: boolean;
  name: string | null;
  email: string | null;
  balance: number | null;
  primary: NavLink[];
  account: NavLink[];
  admin: NavLink[];
  owner: NavLink[];
}

/**
 * `features` are zinc's payment flags (GET Payment/features): a switched-off wallet feature leaves
 * the nav, and the card page appears only when cards are on.
 */
export function navModel(viewer: ViewerState, features: PaymentFeatures): NavModel {
  if (viewer.status !== 'ready') {
    return {
      signedIn: viewer.status !== 'anonymous',
      registered: false,
      name: viewer.status === 'anonymous' ? null : viewer.session.name,
      email: viewer.status === 'anonymous' ? null : viewer.session.email,
      balance: null,
      primary: [{ href: '/schedules', label: { ns: 'shell', key: 'book' }, icon: 'book' }],
      account: [],
      admin: [],
      owner: [],
    };
  }

  const roles = viewer.session.roles;
  const admin = roles.includes('admin');
  const owner = roles.includes('owner');
  const uid = viewer.user.principal.id ?? viewer.session.userId;
  const showWallet = walletVisible(features);
  const mine = (path: string) => (admin ? path : `${path}?${new URLSearchParams({ userId: uid })}`);

  return {
    signedIn: true,
    registered: true,
    name: viewer.user.principal.username ?? viewer.session.name,
    email: viewer.user.principal.email ?? viewer.session.email,
    balance: showWallet ? (viewer.user.wallet?.usable ?? 0) : null,
    primary: [
      { href: '/schedules', label: { ns: 'shell', key: 'book' }, icon: 'book', match: ['/bookings/purchase'] },
      { href: mine('/bookings'), label: { ns: 'shell', key: 'trips' }, icon: 'trips', exclude: ['/bookings/purchase'] },
      // several trips, one payment: only while zinc accepts it (and something can pay it)
      ...(cartMethods(features).initial != null
        ? [
            {
              id: 'cart' as const,
              href: '/cart',
              label: { ns: 'shell' as const, key: 'cart' },
              icon: 'cart' as const,
              cartUserId: uid,
            },
          ]
        : []),
      ...(showWallet
        ? [
            {
              id: 'wallet' as const,
              href: `/wallets/${viewer.user.wallet?.id ?? ''}`,
              label: { ns: 'shell' as const, key: 'wallet' },
              icon: 'wallet' as const,
            },
          ]
        : []),
    ],
    account: [
      { href: mine('/passengers'), label: { ns: 'account', key: 'passengers' }, icon: 'passengers' },
      ...(features.walletWithdrawal
        ? [
            {
              href: mine('/withdrawals'),
              label: { ns: 'account' as const, key: 'withdrawals' },
              icon: 'withdrawals' as const,
            },
          ]
        : []),
      // wallet transactions: nothing to show a customer once every wallet flag is off (admins keep the staff view)
      ...(showWallet || admin
        ? [
            {
              href: mine('/transactions'),
              label: { ns: 'account' as const, key: 'transactions' },
              icon: 'transactions' as const,
            },
          ]
        : []),
      ...(features.card
        ? [
            {
              href: '/payment-methods',
              label: { ns: 'account' as const, key: 'paymentMethods' },
              icon: 'paymentMethods' as const,
            },
          ]
        : []),
      { href: '/profile', label: { ns: 'account', key: 'profile' }, icon: 'profile' },
    ],
    admin: admin
      ? [
          { href: '/costs', label: { ns: 'account', key: 'costs' }, icon: 'costs' },
          { href: '/discounts', label: { ns: 'account', key: 'discounts' }, icon: 'discounts' },
          { href: '/fees', label: { ns: 'account', key: 'fees' }, icon: 'fees' },
          { href: '/stats', label: { ns: 'account', key: 'stats' }, icon: 'stats' },
          { href: '/analysis', label: { ns: 'account', key: 'analysis' }, icon: 'analysis' },
          { href: '/pnl', label: { ns: 'account', key: 'pnl' }, icon: 'pnl' },
          { href: '/wallets', label: { ns: 'account', key: 'wallets' }, icon: 'wallets' },
          { href: '/users', label: { ns: 'account', key: 'users' }, icon: 'users' },
          { href: '/pii-access-log', label: { ns: 'account', key: 'piiAccessLog' }, icon: 'piiLog' },
        ]
      : [],
    // the owner pages also call requireAdmin(), so an owner without admin would only meet a 404
    owner:
      admin && owner
        ? [
            { href: '/partners', label: { ns: 'account', key: 'partners' }, icon: 'partners' },
            { href: '/partners/invoices', label: { ns: 'account', key: 'invoices' }, icon: 'invoices' },
          ]
        : [],
  };
}
