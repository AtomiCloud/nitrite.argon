import type { ViewerState } from '@/lib/auth/viewer';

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
  | 'users'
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

export function navModel(viewer: ViewerState): NavModel {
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
  const mine = (path: string) => (admin ? path : `${path}?${new URLSearchParams({ userId: uid })}`);

  return {
    signedIn: true,
    registered: true,
    name: viewer.user.principal.username ?? viewer.session.name,
    email: viewer.user.principal.email ?? viewer.session.email,
    balance: viewer.user.wallet?.usable ?? 0,
    primary: [
      { href: '/schedules', label: { ns: 'shell', key: 'book' }, icon: 'book', match: ['/bookings/purchase'] },
      { href: mine('/bookings'), label: { ns: 'shell', key: 'trips' }, icon: 'trips', exclude: ['/bookings/purchase'] },
      { href: `/wallets/${viewer.user.wallet?.id ?? ''}`, label: { ns: 'shell', key: 'wallet' }, icon: 'wallet' },
    ],
    account: [
      { href: mine('/passengers'), label: { ns: 'account', key: 'passengers' }, icon: 'passengers' },
      { href: mine('/withdrawals'), label: { ns: 'account', key: 'withdrawals' }, icon: 'withdrawals' },
      { href: mine('/transactions'), label: { ns: 'account', key: 'transactions' }, icon: 'transactions' },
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
