import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { brand } from '@/lib/brand';
import { Logo } from './logo';

export async function SiteFooter() {
  const [t, tf] = await Promise.all([getTranslations('shell'), getTranslations('footer')]);
  return (
    <footer className="bg-muted/40 mb-20 border-t md:mb-0">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-start md:justify-between">
        <div className="flex max-w-sm flex-col gap-3">
          <Logo />
          <p className="text-muted-foreground text-sm">{t('footerTagline')}</p>
        </div>
        <nav aria-label="Legal" className="flex flex-col gap-2 text-sm">
          <Link className="text-muted-foreground hover:text-foreground" href="/policy">
            {tf('refundPolicy')}
          </Link>
          <Link className="text-muted-foreground hover:text-foreground" href="/privacy">
            {tf('privacyPolicy')}
          </Link>
          <Link className="text-muted-foreground hover:text-foreground" href="/terms">
            {tf('termsOfUse')}
          </Link>
        </nav>
      </div>
      <div className="text-muted-foreground border-t py-4 text-center text-xs">
        © {new Date().getFullYear()} {brand.name}
      </div>
    </footer>
  );
}
