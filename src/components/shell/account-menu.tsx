'use client';
import { ChevronDown, LogOut, Menu } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { formatMoney } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { cn } from '@/lib/utils';
import { initials } from './initials';
import { LanguagePicker } from './language-picker';
import { tabBarVisible } from './nav-active';
import { NavIcon } from './nav-icon';
import { NavLinkItem } from './nav-link-item';
import { useLeaving } from './pending-link';
import type { NavLink, NavModel } from './nav-model';
import { ThemePicker } from './theme-picker';

/**
 * Log out is a plain form POST to /sign-out (a full-page navigation, so React never sees it as an action and
 * `useFormStatus` stays idle): the submit event itself marks the button busy until the page unloads. The busy state
 * (`useLeaving('log-out')`) is held by the AccountSheet, which stays mounted, and shared by both account entries:
 * closing and reopening a sheet, or switching entry, during a slow log out keeps the loader and the repeat-press guard.
 */
function LogoutForm({ label, leaving }: { label: string; leaving: ReturnType<typeof useLeaving> }) {
  const tb = useTranslations('busy');
  // busy from the press until the page leaves; a repeat press is ignored for a moment, then can retry
  const [phase, markLeaving] = leaving;
  return (
    <form
      action="/sign-out"
      method="post"
      onSubmit={e => {
        if (phase === 'leaving') e.preventDefault();
        else markLeaving();
      }}
    >
      <Button
        type="submit"
        variant="outline"
        className="w-full"
        loading={phase !== 'idle'}
        busyDisables={phase !== 'waiting'}
        loadingLabel={tb('loggingOut')}
      >
        <LogOut />
        {label}
      </Button>
    </form>
  );
}

/**
 * The account sheet: everything that is not a primary destination. Same
 * content on desktop (avatar button) and mobile (the "Account" tab).
 */
export function AccountSheet({ nav, trigger }: { nav: NavModel; trigger: React.ReactNode }) {
  const t = useTranslations('shell');
  const ta = useTranslations('account');
  const locale = useLocale() as SupportedLocale;
  const [open, setOpen] = useState(false);
  // the log out hop: owned here (not in the sheet's content, so it outlives a close) and shared by name with the other
  // account entry (header on desktop, tab bar on phones), so a resize across the breakpoint keeps it too
  const leaving = useLeaving('log-out');
  const label = (l: NavLink['label']) => (l.ns === 'shell' ? t(l.key) : ta(l.key));

  const group = (title: string | null, links: NavLink[]) =>
    links.length === 0 ? null : (
      <div className="flex flex-col gap-1">
        {title ? (
          <div className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">
            {title}
          </div>
        ) : null}
        {links.map(l => (
          <div key={l.href} onClick={() => setOpen(false)}>
            <NavLinkItem href={l.href} variant="list">
              <NavIcon name={l.icon} className="text-muted-foreground size-4" />
              {label(l.label)}
            </NavLinkItem>
          </div>
        ))}
      </div>
    );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent side="right" className="flex w-full max-w-sm flex-col gap-0 overflow-y-auto p-0 sm:max-w-sm">
        <SheetHeader className="border-b p-5 text-left">
          <div className="flex items-center gap-3">
            <span className="bg-primary text-primary-foreground border-ink font-display flex size-12 shrink-0 items-center justify-center rounded-full border-2 text-lg font-extrabold">
              {initials(nav.name, nav.email)}
            </span>
            <div className="min-w-0">
              <SheetTitle className="truncate">{nav.name ?? nav.email}</SheetTitle>
              <SheetDescription className="truncate">{nav.email}</SheetDescription>
            </div>
          </div>
          {nav.balance != null ? (
            <div className="bg-secondary mt-4 flex items-baseline justify-between rounded-xl px-4 py-3">
              <span className="text-muted-foreground text-sm">{t('balance')}</span>
              <span className="tabular text-xl font-semibold">{formatMoney(nav.balance, locale)}</span>
            </div>
          ) : null}
        </SheetHeader>

        <nav aria-label={t('account')} className="flex flex-col gap-2 p-3">
          {group(null, nav.account)}
          {nav.admin.length > 0 ? <Separator /> : null}
          {group(t('admin'), nav.admin)}
          {nav.owner.length > 0 ? <Separator /> : null}
          {group(t('owner'), nav.owner)}
        </nav>

        <div className="mt-auto flex flex-col gap-4 border-t p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <LanguagePicker />
          <ThemePicker />
          <LogoutForm label={ta('logout')} leaving={leaving} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Header account entry. Desktop: avatar + chevron (it is a menu). Phones: the tab bar's "Account" tab opens the
 * same sheet, so the header button is hidden while the tab bar is on screen (one entry per screen, Klook ref)
 * and comes back where the tab bar does not (checkout, viewers without a tab bar).
 */
export function AccountMenu({ nav }: { nav: NavModel }) {
  const t = useTranslations('shell');
  const pathname = usePathname();
  const hideOnPhone = tabBarVisible(nav.registered, pathname);
  return (
    <AccountSheet
      nav={nav}
      trigger={
        <button
          type="button"
          aria-label={t('openMenu')}
          data-testid="account-menu"
          className={cn(
            'hover:bg-secondary focus-visible:outline-ink data-[state=open]:bg-secondary inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 md:pr-2 md:pl-1',
            hideOnPhone && 'max-md:hidden',
          )}
        >
          <span className="bg-primary text-primary-foreground hidden size-9 items-center justify-center rounded-full text-sm font-semibold md:flex">
            {initials(nav.name, nav.email)}
          </span>
          <ChevronDown className="text-muted-foreground hidden size-3.5 md:block" aria-hidden="true" />
          <Menu className="size-5 md:hidden" aria-hidden="true" />
        </button>
      }
    />
  );
}
