/**
 * Which messages the browser gets. The root layout used to hand EVERY catalog (legal pages, admin, invoices…, about
 * 150 KB of JSON per locale) to NextIntlClientProvider, so every first page load carried it inline. Server components
 * read their messages on the server and never need them in the browser; only components that run in the browser do.
 *
 * Signed-out visitors get publicMessages() (messages.ts: only the public pages' controls); customers get the
 * namespaces their browser components use; staff (admin / owner) get the staff pages' ones too.
 * client-messages.test.ts walks the import graph and fails when a browser component uses a namespace missing here.
 */

import { publicMessages, type Messages } from './messages';

/** `useTranslations('…')` namespaces of browser components on pages anyone can open. */
export const CUSTOMER_NAMESPACES = [
  'account',
  'accountPages.profile',
  'accountPages.register',
  'actions',
  'adminOps.pii.access',
  'adminOps.pii.banner',
  'adminOps.pii.errors',
  'adminOps.pii',
  'auth',
  'bookingActions',
  'busy',
  'bookings.list',
  'bookings.purchase',
  'bookings.release',
  'bookings.slots',
  'calendar',
  'cards',
  'cart',
  'fields',
  'flow',
  'landing.hero',
  'passengers',
  'profile',
  'purchaseFlow',
  'schedules',
  'shell',
  'system',
  'trips',
  'ui',
  // the money pages (wallet, transactions, withdrawals) translate with full keys through useMoney(): ROOT_CALLERS
  'fees',
  'money',
  'status',
  'transactions',
  'validation',
  'wallets',
  'withdrawals',
] as const;

/** Extra namespaces for the staff-only pages (STAFF_ROUTES in client-namespaces.scan.ts). */
export const STAFF_NAMESPACES = [
  'admin',
  'adminOps',
  'analysis',
  'discounts',
  'errors',
  'historyGate',
  'insightsUi',
  'invoices',
  'partners',
  'pnl',
  'stats',
] as const;

/**
 * Browser modules that call `useTranslations()` without a namespace, and the top-level namespaces their keys (and
 * the keys of the modules they hand the translator to, e.g. everything that calls `useMoney()`) start with.
 * The test fails when a new one appears or uses a namespace not listed, so it gets added above.
 */
const MONEY = [
  'account',
  'actions',
  'fees',
  'fields',
  'money',
  'status',
  'transactions',
  'validation',
  'wallets',
  'withdrawals',
];
const INVOICES = ['actions', 'admin', 'analysis', 'invoices', 'status'];
export const ROOT_CALLERS: Record<string, readonly string[]> = {
  'features/money/ui.tsx': MONEY,
  'features/insights/invoices/invoice-ui.tsx': INVOICES,
  'features/insights/invoices/invoices-view.tsx': INVOICES,
  'features/insights/invoices/manual-pricing.tsx': INVOICES,
  'features/insights/invoices/use-invoices.ts': INVOICES,
};

type Tree = { [key: string]: unknown };

/** Copy only `paths` (dotted namespaces) out of `messages`; a missing path is skipped. Never mutates `messages`. */
export function pickMessages(messages: Tree, paths: readonly string[]): Tree {
  const wanted = new Set(paths);
  const out: Tree = {};
  for (const path of wanted) {
    const keys = path.split('.');
    // an ancestor namespace is copied whole already
    if (keys.some((_, i) => i > 0 && wanted.has(keys.slice(0, i).join('.')))) continue;
    let from: unknown = messages;
    for (const k of keys) from = from != null && typeof from === 'object' ? (from as Tree)[k] : undefined;
    if (from === undefined) continue;
    // no ancestor is copied, so every object on the way down is one made here, never a shared catalog object
    let to = out;
    for (const k of keys.slice(0, -1)) to = (to[k] ??= {}) as Tree;
    to[keys[keys.length - 1]] = from;
  }
  return out;
}

/**
 * On top of publicMessages() for signed-out visitors: the controls of the other pages they can open
 * (client-namespaces.scan.ts VISITOR_ROUTES). /card/updated works signed out (the email's token is the credential).
 */
export const VISITOR_EXTRA = ['cards'] as const;

export type Audience = 'visitor' | 'customer' | 'staff';

export function clientMessages(messages: Tree, audience: Audience): Tree {
  if (audience === 'visitor')
    return { ...publicMessages(messages as Messages), ...pickMessages(messages, VISITOR_EXTRA) };
  return pickMessages(
    messages,
    audience === 'staff' ? [...CUSTOMER_NAMESPACES, ...STAFF_NAMESPACES] : CUSTOMER_NAMESPACES,
  );
}
