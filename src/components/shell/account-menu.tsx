'use client';
import { LogOut, Menu } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { formatMoney } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { cn } from '@/lib/utils';
import { LanguagePicker } from './language-picker';
import { NavIcon } from './nav-icon';
import { NavLinkItem } from './nav-link-item';
import type { NavLink, NavModel } from './nav-model';
import { ThemePicker } from './theme-picker';

function initials(name: string | null, email: string | null): string {
  const s = (name ?? email ?? '?').trim();
  return s.slice(0, 1).toUpperCase();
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
            <span className="bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-full text-lg font-semibold">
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

        <div className="mt-auto flex flex-col gap-4 border-t p-5">
          <LanguagePicker />
          <ThemePicker />
          <form action="/sign-out" method="post">
            <Button type="submit" variant="outline" className="w-full">
              <LogOut />
              {ta('logout')}
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AccountMenu({ nav }: { nav: NavModel }) {
  const t = useTranslations('shell');
  return (
    <AccountSheet
      nav={nav}
      trigger={
        <Button variant="ghost" size="icon" aria-label={t('openMenu')} className={cn('rounded-full')}>
          <span className="bg-primary text-primary-foreground hidden size-9 items-center justify-center rounded-full text-sm font-semibold md:flex">
            {initials(nav.name, nav.email)}
          </span>
          <Menu className="md:hidden" />
        </Button>
      }
    />
  );
}
