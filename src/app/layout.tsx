import type { Metadata, Viewport } from 'next';
import { bricolage, figtree, geistMono } from './fonts';
import { NextIntlClientProvider } from 'next-intl';
import { preconnect } from 'react-dom';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { Providers } from '@/components/shell/providers';
import { SiteFooter } from '@/components/shell/site-footer';
import { SiteHeader } from '@/components/shell/site-header';
import { BottomNav } from '@/components/shell/bottom-nav';
import { Analytics } from '@/components/shell/analytics';
import { NavProgress } from '@/components/shell/nav-progress';
import { RouteLoaderHold } from '@/components/shell/route-loader-hold';
import { brand } from '@/lib/brand';
import { publicMessages, type Messages } from '@/i18n/messages';
import { getViewer } from '@/lib/auth/viewer';
import { paymentFeatures } from '@/features/cards/gateway';
import { navModel } from '@/components/shell/nav-model';
import { clientMessages } from '@/i18n/client-messages';
import { isAdmin, isOwner } from '@/lib/auth/roles';
import { authMockEnabled, serverEnv, signInEnabled } from '@/lib/env.server';
import './globals.css';
import './loading.css';

// Every page depends on the signed-in viewer (cookies) and on runtime env, so
// nothing is prerendered at build time; the image builds with no secrets.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('landing.meta');
  return {
    title: { default: brand.name, template: `%s · ${brand.name}` },
    description: t('description'),
    metadataBase: process.env.APP_BASE_URL ? new URL(process.env.APP_BASE_URL) : undefined,
    applicationName: brand.name,
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbf6ec' },
    { media: '(prefers-color-scheme: dark)', color: '#0e1a24' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, viewer, t, features, messages] = await Promise.all([
    getLocale(),
    getViewer(),
    getTranslations('shell'),
    paymentFeatures(),
    getMessages(),
  ]);
  const nav = navModel(viewer, features);
  // Only the messages browser components use ride along with the page (see src/i18n/client-messages.ts).
  const staff = viewer.status === 'ready' && (isAdmin(viewer.session.roles) || isOwner(viewer.session.roles));
  // A signed-out visitor's next stop is usually Logto's hosted sign-in page: open that connection now, so the
  // redirect skips the DNS + TLS round trips (about 1.7 s on a slow 4G phone).
  if (viewer.status === 'anonymous' && !authMockEnabled() && signInEnabled()) {
    preconnect(new URL(serverEnv().LOGTO_ENDPOINT).origin);
  }

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${figtree.variable} ${bricolage.variable} ${geistMono.variable}`}
      data-palette={brand.palette}
    >
      <body className="min-h-dvh font-sans">
        <NavProgress />
        <NextIntlClientProvider
          messages={
            viewer.status === 'anonymous' ? publicMessages(messages as Messages) : clientMessages(messages, staff)
          }
        >
          <Providers signedIn={viewer.status !== 'anonymous'}>
            <a
              href="#main"
              className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2"
            >
              {t('skipToContent')}
            </a>
            <div className="flex min-h-dvh flex-col">
              <SiteHeader nav={nav} />
              <main id="main" className="flex-1">
                {children}
                <RouteLoaderHold />
              </main>
              <SiteFooter />
            </div>
            <BottomNav nav={nav} />
          </Providers>
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
