import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import { LandingScene } from '@/features/account/landing/landing-scenes/landing-scene';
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

/**
 * Phone seal: fills the slot's height (an absolutely positioned child resolves `100%` against the slot's final,
 * flexed size), 3:2 from the aspect box, capped at 336px wide and at the viewport width.
 */
const SEAL_FILL: React.CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '50%',
  translate: '-50% -50%',
  width: 'auto',
  height: 'min(100%, 14rem, calc((100vw - 2rem) / 1.5))',
};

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
      <section
        aria-label={t('ariaLabel')}
        className="relative flex min-h-[calc(100svh-8rem)] flex-col overflow-x-clip md:min-h-[calc(100svh-4rem)]"
      >
        <div className="relative mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pt-2 pb-4 sm:pt-8 md:pt-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 xl:grid-cols-[34rem_minmax(0,1fr)]">
          {/* Phones: the column is exactly as tall as the room above the fold (and the signed-in tab bar). The seal
              slot's height depends ONLY on the viewport (room left after a worst-case headline + subtitle + the
              ticket), the words sit right under it and the ticket is pinned to the bottom. So a web-font swap that
              re-wraps the copy only moves the spare space between the subtitle and the ticket, never the seal or
              the ticket (that was a 0.1+ layout shift), and a home-bar inset or long copy shrink the seal smoothly
              instead of pushing the button under the tab bar. Short phones compact the copy, gaps and ticket
              padding while keeping the art floor and full-size controls. */}
          <div
            style={{ '--hero-reserve': signedIn ? 'var(--tabbar-h)' : '0px' } as React.CSSProperties}
            className="page-enter flex flex-col items-center gap-3 text-center max-sm:min-h-[calc(100svh-5.375rem-var(--hero-reserve))] sm:gap-6 lg:items-start lg:text-left max-sm:[@media(max-height:700px)]:gap-1.5"
          >
            {/* Phones retain their leading art slot; larger screens use the full HeroArt beside the words. */}
            <div
              data-testid="hero-seal-slot"
              className="relative h-[clamp(7.5rem,calc(100svh-34.75rem-var(--hero-reserve)),17rem)] w-full shrink-0 sm:hidden"
            >
              <LandingScene scene="hero" instance="mobile" style={SEAL_FILL} />
            </div>
            <p className="text-muted-foreground text-sm font-semibold max-sm:sr-only">{tl('eyebrow')}</p>
            <h1 className="text-4xl leading-[0.95] font-extrabold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[5.25rem] max-sm:[@media(max-height:700px)]:text-[1.75rem]">
              {tl.rich('headlineRich', {
                hl: chunks => <span className="marker">{chunks}</span>,
              })}
            </h1>
            <p className="text-muted-foreground max-w-lg text-base text-pretty sm:text-lg md:text-xl max-sm:[@media(max-height:700px)]:text-sm">
              {t('subtitle')}
            </p>
            <div className="relative w-full max-w-xl text-left max-sm:mt-auto">
              <div className="relative">
                <HeroSearch todayIso={todayIso} signedIn={signedIn || !canSignIn} />
              </div>
            </div>
          </div>
          <div className="hidden px-6 pb-6 sm:block md:px-12 lg:px-0 xl:-mr-[clamp(2rem,calc((100vw_-_1280px)/2_+_2rem),4.5rem)]">
            <HeroArt />
          </div>
        </div>
        {/* BunnyBooker: a centred "see how it works" with a bouncing arrow at the foot of the hero */}
        <a
          href="#how-it-works"
          className="group text-foreground focus-visible:ring-ring mx-auto mt-6 mb-2 flex min-h-11 flex-col items-center gap-2 rounded-md px-3 py-2 text-lg font-bold focus-visible:ring-2 focus-visible:outline-none md:text-xl"
        >
          {t('seeHowItWorks')}
          <span className="bg-card border-ink flex size-10 items-center justify-center rounded-full border-2 shadow-[0_3px_0_0_var(--shadow-ink)] motion-safe:animate-bounce">
            <ChevronDown className="size-5" aria-hidden="true" />
          </span>
        </a>
      </section>

      <HowItWorks />
      <Benefits />
      <Facts />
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
