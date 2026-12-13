import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import { CtaLink } from '@/features/account/landing/cta-link';
import { HeroSearch } from '@/features/account/landing/hero-search';
import {
  Benefits,
  FaqSection,
  FinalCta,
  HeroTicket,
  HowItWorks,
  Reviews,
} from '@/features/account/landing/landing-sections';
import { brand } from '@/lib/brand';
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
    twitter: { card: 'summary', title: t('ogTitle'), description: own('ogDescription') },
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

  const [t, tl, own] = await Promise.all([
    getTranslations('landing.hero'),
    getTranslations('accountPages.landing'),
    getTranslations('accountPages.landing.meta'),
  ]);
  const today = singaporeToday();
  const todayIso = `${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}`;
  const ctaHref = signedIn ? '/schedules' : `/sign-in?${new URLSearchParams({ returnTo: '/schedules' })}`;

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
      <section aria-label={t('ariaLabel')} className="relative overflow-hidden bg-[image:var(--hero)] text-white">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full opacity-[0.04]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="rails" width="64" height="64" patternUnits="userSpaceOnUse">
              <path d="M0 40h64M0 48h64" stroke="white" strokeWidth="1" />
              <path d="M8 34v20M24 34v20M40 34v20M56 34v20" stroke="white" strokeWidth="2" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#rails)" />
        </svg>
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:py-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-24">
          <div className="flex flex-col gap-6">
            <p className="text-sm font-medium tracking-wide text-white/80">{tl('eyebrow')}</p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-6xl">{tl('headline')}</h1>
            <p className="max-w-xl text-lg text-pretty text-white/85">{t('subtitle')}</p>
            <HeroSearch todayIso={todayIso} signedIn={signedIn} />
            <a
              href="#how-it-works"
              className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-sm font-medium text-white/85 underline-offset-4 hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              {t('seeHowItWorks')}
              <ChevronDown className="size-4" aria-hidden="true" />
            </a>
          </div>
          <div className="hidden lg:block">
            <HeroTicket />
          </div>
        </div>
      </section>

      <HowItWorks />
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
