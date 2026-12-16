import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import { Mascot } from '@/components/brand/mascot';
import { CtaLink } from '@/features/account/landing/cta-link';
import { HeroSearch } from '@/features/account/landing/hero-search';
import {
  Benefits,
  Facts,
  FaqSection,
  FinalCta,
  HeroArt,
  HowItWorks,
  Reviews,
} from '@/features/account/landing/landing-sections';
import { brand } from '@/lib/brand';
import { signInEnabled } from '@/lib/env.server';
import { getViewer } from '@/lib/auth/viewer';
import { singaporeToday } from '@/lib/time/singapore';

const OG_LOCALE = { en: 'en_SG', zh: 'zh_CN', ms: 'ms_MY' } as const;

export async function generateMetadata(): Promise<Metadata> {
  const [t, own, locale] = await Promise.all([
    getTranslations('landing.meta'),
    getTranslations('accountPages.landing.meta'),
    getLocale(),
  ]);
  const base = process.env.APP_BASE_URL;
  return {
    // absolute: skip the "· SnatcherSeal" suffix, the title already carries the name
    title: { absolute: t('title') },
    description: own('description'),
    keywords: t('keywords'),
    // no domain yet: the canonical URL only exists once APP_BASE_URL is set
    alternates: base ? { canonical: '/' } : undefined,
    openGraph: {
      type: 'website',
      siteName: brand.name,
      title: t('ogTitle'),
      description: own('ogDescription'),
      locale: OG_LOCALE[locale as keyof typeof OG_LOCALE] ?? 'en_SG',
    },
    twitter: { card: 'summary_large_image', title: t('ogTitle'), description: own('ogDescription') },
  };
}

/**
 * Landing. Public for everyone; a signed-in user with no zinc account is sent
 * to /register (argon's root layout rule). CTAs: signed in → /schedules,
 * signed out → sign-in first, then /schedules.
 */
export default async function Home() {
  const viewer = await getViewer();
  if (viewer.status === 'unregistered') redirect('/register');
  const signedIn = viewer.status === 'ready';
  // with no Logto app configured yet there is no sign-in: the public pages are the whole site
  const canSignIn = signInEnabled();

  const [t, tl, own] = await Promise.all([
    getTranslations('landing.hero'),
    getTranslations('accountPages.landing'),
    getTranslations('accountPages.landing.meta'),
  ]);
  const today = singaporeToday();
  const todayIso = `${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}`;
  const ctaHref = signedIn || !canSignIn ? '/schedules' : `/sign-in?${new URLSearchParams({ returnTo: '/schedules' })}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: brand.name,
    description: own('description'),
    serviceType: 'KTMB Shuttle Tebrau ticket booking assistant',
    areaServed: ['Singapore', 'Johor Bahru'],
    ...(process.env.APP_BASE_URL ? { url: process.env.APP_BASE_URL } : {}),
  };

  return (
    <>
      <section aria-label={t('ariaLabel')} className="relative overflow-x-clip">
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-6 md:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:pt-20">
          <div className="page-enter flex flex-col gap-6">
            <p className="text-muted-foreground text-sm font-semibold">{tl('eyebrow')}</p>
            <h1 className="text-[2.9rem] leading-[0.95] font-extrabold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[5.25rem]">
              {tl.rich('headlineRich', {
                hl: chunks => <span className="marker">{chunks}</span>,
              })}
            </h1>
            <p className="text-muted-foreground max-w-lg text-lg text-pretty md:text-xl">{t('subtitle')}</p>
            <div className="relative mt-10 sm:mt-0">
              {/* phones: the seal peeks over the ticket so it is above the fold */}
              <Mascot mood="wave" priority className="absolute -top-[5.4rem] right-4 w-24 sm:hidden" sizes="96px" />
              <div className="relative">
                <HeroSearch todayIso={todayIso} signedIn={signedIn || !canSignIn} />
              </div>
            </div>
            <a
              href="#how-it-works"
              className="group text-foreground focus-visible:ring-ring inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-bold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
            >
              {t('seeHowItWorks')}
              <span className="bg-secondary flex size-7 items-center justify-center rounded-full transition-transform group-hover:translate-y-0.5">
                <ChevronDown className="size-4" aria-hidden="true" />
              </span>
            </a>
          </div>
          <div className="hidden px-12 pb-6 sm:block lg:px-0">
            <HeroArt />
          </div>
        </div>
      </section>

      <HowItWorks />
      <Facts />
      <Benefits />
      <Reviews />
      <FaqSection />
      <FinalCta href={ctaHref} />
      {/* kept for argon parity: a plain link CTA near the fold for no-JS visitors */}
      <noscript>
        <CtaLink href={ctaHref}>{t('cta')}</CtaLink>
      </noscript>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </>
  );
}
