import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonVariants } from '@/components/ui/button';
import { signInEnabled } from '@/lib/env.server';
import { formatMoney } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { AccountMenu } from './account-menu';
import { Logo } from './logo';
import { PendingLink } from './pending-link';
import { NavIcon } from './nav-icon';
import type { NavModel } from './nav-model';
import { NavLinkItem } from './nav-link-item';
import { CartBadge } from '@/features/cart/cart-badge';
import { PreferencesMenu } from './preferences-menu';

/** Sticky top bar. Desktop: primary links + balance + account menu. Mobile: logo + balance + menu. */
export async function SiteHeader({ nav }: { nav: NavModel }) {
  const [t, ta, tb, locale] = await Promise.all([
    getTranslations('shell'),
    getTranslations('account'),
    getTranslations('busy'),
    getLocale(),
  ]);
  const walletLink = nav.primary.find(l => l.id === 'wallet');
  const label = (l: NavModel['primary'][number]['label']) => (l.ns === 'shell' ? t(l.key) : ta(l.key));

  return (
    <header className="bg-background/90 supports-[backdrop-filter]:bg-background/75 sticky top-0 z-40 border-b backdrop-blur-md">
      {/* under 360px (a 320px phone) the gaps and padding tighten so Sign in and the menus still fit */}
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 max-[359px]:gap-2 max-[359px]:px-3">
        <Link href="/" className="focus-visible:ring-ring rounded-md focus-visible:ring-2 focus-visible:outline-none">
          <Logo />
        </Link>

        {nav.registered ? (
          <nav aria-label={t('primaryNav')} className="ml-4 hidden items-center gap-1 md:flex">
            {nav.primary.map(l => (
              <NavLinkItem
                key={l.href}
                href={l.href}
                match={l.match}
                exclude={l.exclude}
                variant="top"
                className="relative"
              >
                <NavIcon name={l.icon} className="size-4" />
                {label(l.label)}
                {l.id === 'cart' && l.cartUserId ? <CartBadge userId={l.cartUserId} /> : null}
              </NavLinkItem>
            ))}
          </nav>
        ) : null}

        <div className="ml-auto flex items-center gap-2 max-[359px]:gap-1">
          {nav.balance != null && walletLink ? (
            <Link
              href={walletLink.href}
              className="tabular bg-sun text-sun-foreground border-ink shadow-pop-sm hidden rounded-full border-2 px-3 py-1 text-sm font-bold transition-transform hover:-rotate-2 sm:inline-flex sm:items-center sm:gap-2"
            >
              <span className="font-semibold opacity-75">{t('balance')}</span>
              {formatMoney(nav.balance, locale as SupportedLocale)}
            </Link>
          ) : null}
          {nav.signedIn ? (
            <AccountMenu nav={nav} />
          ) : (
            <>
              <PreferencesMenu />
              {/* no Logto app yet: nothing to sign in to, so no button (see signInEnabled) */}
              {signInEnabled() ? (
                // a full-page hop to Logto: "Signing in…" shows in the button from the press until the page leaves
                <PendingLink
                  href="/sign-in"
                  data-slot="button"
                  data-variant="catch"
                  data-testid="header-sign-in"
                  loadingLabel={tb('signingIn')}
                  className={buttonVariants({ variant: 'catch', size: 'sm' })}
                >
                  {ta('signIn')}
                </PendingLink>
              ) : null}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
