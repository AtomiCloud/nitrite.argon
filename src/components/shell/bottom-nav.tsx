'use client';
import { CircleUserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AccountSheet } from './account-menu';
import { NavIcon } from './nav-icon';
import { isActive, tabBarVisible } from './nav-active';
import { NavLinkItem } from './nav-link-item';
import { CartBadge } from '@/features/cart/cart-badge';
import type { NavModel } from './nav-model';

/** Mobile tab bar (thumb reach): Book · Trips · Wallet · Account. Hidden from md up. */
export function BottomNav({ nav }: { nav: NavModel }) {
  const t = useTranslations('shell');
  const ta = useTranslations('account');
  const pathname = usePathname();
  // Checkout has its own sticky total bar; two fixed bars would crowd the thumb zone.
  if (!tabBarVisible(nav.registered, pathname)) return null;

  return (
    <nav
      aria-label={t('primaryNav')}
      className="pb-safe bg-card/95 fixed inset-x-0 bottom-0 z-40 h-(--tabbar-h) border-t-2 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex h-full max-w-md items-stretch px-2 pt-1">
        {nav.primary.map(l => (
          <NavLinkItem
            key={l.href}
            href={l.href}
            match={l.match}
            exclude={l.exclude}
            variant="tab"
            className="relative"
          >
            <NavIcon name={l.icon} className="size-5" filled={isActive(pathname, l.href, l.match, l.exclude)} />
            {l.label.ns === 'shell' ? t(l.label.key) : ta(l.label.key)}
            {l.id === 'cart' && l.cartUserId ? (
              <CartBadge userId={l.cartUserId} className="top-0 right-auto left-1/2 ml-2" />
            ) : null}
          </NavLinkItem>
        ))}
        <AccountSheet
          nav={nav}
          trigger={
            <button
              type="button"
              className="text-foreground/70 focus-visible:outline-ink flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 [&>svg]:h-7 [&>svg]:w-12 [&>svg]:rounded-full [&>svg]:px-3 [&>svg]:py-1 [&>svg]:transition-colors"
            >
              <CircleUserRound className="size-5" aria-hidden="true" />
              {t('account')}
            </button>
          }
        />
      </div>
    </nav>
  );
}
