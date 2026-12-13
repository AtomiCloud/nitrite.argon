import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ViewerState } from '@/lib/auth/viewer';
import { navModel } from './nav-model';

const appDir = join(__dirname, '..', '..', 'app');

function pages(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) pages(p, out);
    else if (e.name === 'page.tsx') out.push('/' + relative(appDir, dir).split(sep).join('/'));
  }
  return out.map(r => (r === '/.' || r === '/' ? '/' : r)).sort();
}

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
  '/wallets/deposit': 'wallet page "Deposit" button',
  '/wallets/deposit/success': 'payment gateway return URL',
  '/wallets/deposit/cancel': 'payment gateway return URL',
  '/wallets/deposit/failed': 'payment gateway return URL',
};

describe('navigation covers every page', () => {
  const nav = navModel(viewer);
  const footer = readFileSync(join(__dirname, 'site-footer.tsx'), 'utf8');
  const linked = new Set<string>([
    ...[...nav.primary, ...nav.account, ...nav.admin, ...nav.owner].map(l => l.href.split('?')[0]),
    ...[...footer.matchAll(/href="([^"]+)"/g)].map(m => m[1]),
  ]);

  const staticPages = pages(appDir).filter(r => !r.includes('['));

  it('finds the pages', () => {
    expect(staticPages.length).toBeGreaterThanOrEqual(25);
  });

  it.each(staticPages)('%s is in the nav, the footer or has a documented entry point', route => {
    const wallet = route === '/wallets/w-1';
    expect(wallet || linked.has(route) || route in REACHED_FROM_ELSEWHERE).toBe(true);
  });

  it('the wallet link resolves to the wallet detail route', () => {
    expect(nav.primary.some(l => l.href === '/wallets/w-1')).toBe(true);
  });

  it('exceptions are real pages (no stale entries)', () => {
    for (const r of Object.keys(REACHED_FROM_ELSEWHERE)) expect(staticPages).toContain(r);
  });

  it('every nav label exists in the catalog', async () => {
    const en = (await import('@/lib/i18n/locales/en.json')).default as unknown as Record<
      string,
      Record<string, unknown>
    >;
    for (const l of [...nav.primary, ...nav.account, ...nav.admin, ...nav.owner]) {
      expect(en[l.label.ns]?.[l.label.key], `${l.label.ns}.${l.label.key}`).toBeTypeOf('string');
    }
  });
});
