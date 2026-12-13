import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { AccountMenu } from './account-menu';
import { Logo } from './logo';
import { NavIcon } from './nav-icon';
import type { NavModel } from './nav-model';
import { NavLinkItem } from './nav-link-item';
import { PreferencesMenu } from './preferences-menu';

/** Sticky top bar. Desktop: primary links + balance + account menu. Mobile: logo + balance + menu. */
export async function SiteHeader({ nav }: { nav: NavModel }) {
  const [t, ta, locale] = await Promise.all([getTranslations('shell'), getTranslations('account'), getLocale()]);
  const label = (l: NavModel['primary'][number]['label']) => (l.ns === 'shell' ? t(l.key) : ta(l.key));

  return (
    <header className="bg-background/85 supports-[backdrop-filter]:bg-background/70 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="focus-visible:ring-ring rounded-md focus-visible:ring-2 focus-visible:outline-none">
          <Logo />
        </Link>

        {nav.registered ? (
          <nav aria-label={t('primaryNav')} className="ml-4 hidden items-center gap-1 md:flex">
            {nav.primary.map(l => (
              <NavLinkItem key={l.href} href={l.href} match={l.match} exclude={l.exclude} variant="top">
                <NavIcon name={l.icon} className="size-4" />
                {label(l.label)}
              </NavLinkItem>
            ))}
          </nav>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          {nav.balance != null ? (
            <Link
              href={nav.primary[2]?.href ?? '/'}
              className="tabular bg-card hover:bg-accent hidden rounded-full border px-3 py-1.5 text-sm font-medium shadow-xs sm:inline-flex sm:items-center sm:gap-2"
            >
              <span className="text-muted-foreground">{t('balance')}</span>
              {formatMoney(nav.balance, locale as SupportedLocale)}
            </Link>
          ) : null}
          {nav.signedIn ? (
            <AccountMenu nav={nav} />
          ) : (
            <>
              <PreferencesMenu />
              <Button asChild>
                <a href="/sign-in">{ta('signIn')}</a>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
