import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Mascot } from '@/components/brand/mascot';
import { Wave } from '@/components/brand/wave';
import { brand } from '@/lib/brand';
import { Logo } from './logo';

/** Full-bleed navy footer with a drifting wave edge and the seal peeking over it. */
export async function SiteFooter() {
  const [t, tf] = await Promise.all([getTranslations('shell'), getTranslations('footer')]);
  return (
    <footer className="bg-block text-block-foreground relative mt-16 pb-[calc(var(--tabbar-h)+1rem)] md:mt-24 md:pb-0">
      <Wave fill="var(--block)" speed="slow" />
      <div className="relative mx-auto grid max-w-6xl gap-8 px-4 pt-10 pb-10 md:grid-cols-[1fr_auto] md:pt-12">
        <Mascot
          mood="wave"
          className="footer-seal pointer-events-none absolute -top-24 right-6 hidden w-28 md:block lg:right-16"
          sizes="112px"
        />
        <div className="flex max-w-md flex-col gap-3">
          <Logo className="[&_span.text-catch-deep]:text-catch" />
          <p className="text-block-foreground/75 text-sm leading-6">{t('footerTagline')}</p>
        </div>
        <nav aria-label="Legal" className="flex flex-col gap-2.5 text-sm font-medium">
          <Link className="text-block-foreground/80 hover:text-block-foreground hover:underline" href="/policy">
            {tf('refundPolicy')}
          </Link>
          <Link className="text-block-foreground/80 hover:text-block-foreground hover:underline" href="/privacy">
            {tf('privacyPolicy')}
          </Link>
          <Link className="text-block-foreground/80 hover:text-block-foreground hover:underline" href="/terms">
            {tf('termsOfUse')}
          </Link>
        </nav>
      </div>
      <div className="border-block-foreground/15 text-block-foreground/60 relative border-t py-4 text-center text-xs">
        © {new Date().getFullYear()} {brand.name}
      </div>
    </footer>
  );
}
