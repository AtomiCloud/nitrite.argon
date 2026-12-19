import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ViewerState } from '@/lib/auth/viewer';
import { navModel } from './nav-model';
import { type PaymentFeatures } from '@/features/cards/model';

const appDir = join(__dirname, '..', '..', 'app');

function pages(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) pages(p, out);
    else if (e.name === 'page.tsx') out.push('/' + relative(appDir, dir).split(sep).join('/'));
  }
  return out.map(r => (r === '/.' || r === '/' ? '/' : r)).sort();
}

const ALL_ON: PaymentFeatures = {
  card: true,
  cardBookings: true,
  walletTopUp: true,
  walletWithdrawal: true,
  walletPurchase: true,
  multiTripSubmit: true,
  maxLinesPerSubmit: 10,
  payNowBookings: false,
  multiSlot: false,
  partyTogether: false,
  maxSlotsPerLine: 0,
};

const viewer: ViewerState = {
  status: 'ready',
  session: {
    userId: 'u-1',
    roles: ['admin', 'owner'],
    name: 'a',
    email: 'a@example.com',
    picture: null,
    accessToken: 't',
  },
  user: { principal: { id: 'u-1', username: 'a' }, wallet: { id: 'w-1', usable: 1 } },
} as unknown as ViewerState;

/** Pages that are not menu items: reached from another page, a redirect or an auth flow. */
const REACHED_FROM_ELSEWHERE: Record<string, string> = {
  '/': 'logo link in the header',
  '/register': 'redirect for signed-in viewers with no zinc user',
  '/bookings/purchase': 'schedules page "Book" button',
  '/bookings/purchase/success': 'checkout redirect after purchase',
  '/cart/success': 'cart checkout redirect after the payment',
  '/wallets/deposit': 'wallet page "Deposit" button',
  '/wallets/deposit/success': 'payment gateway return URL',
  '/wallets/deposit/cancel': 'payment gateway return URL',
  '/wallets/deposit/failed': 'payment gateway return URL',
  '/sign-in/unavailable': '/sign-in redirects here while the Logto app is not configured',
  '/card/updated': 'declined-card email button (zinc emails /card/updated?t=<token>)',
  '/ui-gallery': 'design-review page for screenshots (AUTH_MOCK only, 404s otherwise)',
  '/ui-gallery/card-hosted': 'hosted card hand-over with a stub SDK for e2e (AUTH_MOCK only, 404s otherwise)',
};

describe('navigation covers every page', () => {
  const nav = navModel(viewer, ALL_ON);
  const footer = readFileSync(join(__dirname, 'site-footer.tsx'), 'utf8');
  const linked = new Set<string>([
    ...[...nav.primary, ...nav.account, ...nav.admin, ...nav.owner].map(l => l.href.split('?')[0]),
    ...[...footer.matchAll(/href="([^"]+)"/g)].map(m => m[1]),
  ]);

  const staticPages = pages(appDir).filter(r => !r.includes('['));

  it('finds the pages', () => {
    // Arrange: the app/ directory is scanned at the top of this block (staticPages)
    // Act
    // that scan is the act; it has already run, so there is nothing further to invoke
    // Assert
    expect(staticPages.length).toBeGreaterThanOrEqual(25);
  });

  it.each(staticPages)('%s is in the nav, the footer or has a documented entry point', route => {
    // Arrange: the table row is the arrangement
    const wallet = route === '/wallets/w-1';
    // Act
    const inNavOrFooter = linked.has(route);
    const documented = route in REACHED_FROM_ELSEWHERE;
    // Assert
    expect(wallet || inNavOrFooter || documented).toBe(true);
  });

  it('the wallet link resolves to the wallet detail route', () => {
    // Arrange: the nav model is built once at the top of this block
    // Act
    const hasWalletLink = nav.primary.some(l => l.href === '/wallets/w-1');
    // Assert
    expect(hasWalletLink).toBe(true);
  });

  it('exceptions are real pages (no stale entries)', () => {
    // Arrange
    const exceptions = Object.keys(REACHED_FROM_ELSEWHERE);
    // Act
    // the page scan is the act; it has already run at the top of this block, so there is nothing further to invoke
    // Assert
    for (const r of exceptions) expect(staticPages).toContain(r);
  });

  it('every nav label exists in the catalog', async () => {
    // Arrange: the nav model is built once at the top of this block
    // Act
    const en = (await import('@/lib/i18n/locales/en.json')).default as unknown as Record<
      string,
      Record<string, unknown>
    >;
    // Assert
    for (const l of [...nav.primary, ...nav.account, ...nav.admin, ...nav.owner]) {
      expect(en[l.label.ns]?.[l.label.key], `${l.label.ns}.${l.label.key}`).toBeTypeOf('string');
    }
  });
});
