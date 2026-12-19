'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { problemMessage, type Failure } from '@/lib/api/problem';
import { sdkEnv, type AirwallexEnv } from '@/lib/env.shared';
import { cardApi, type CardApi } from './api';
import {
  confirmFakeIntent,
  FAKE_CARDS,
  loadSdk as loadAirwallexSdk,
  redirectToHostedPage,
  returnUrls,
  type AirwallexSdk,
  type HostedLocale,
} from './hosted';
import type { CardSetup } from './model';
import { formatRetryAt, isSetupLimit, setupLimitRetryAt } from './setup-limit';
import { canPress, nextPhase, showsOpeningScreen, type SaveEvent, type SavePhase } from './save-phase';

export type { SavePhase } from './save-phase';

/** How long the page may stay on "opening" after the redirect was handed over before it gives up and restores itself. */
export const REDIRECT_PATIENCE_MS = 30_000;

export const FAKE_BRANDS = ['visa', 'mastercard', 'amex'] as const;

/** This page (path + query) as the place to come back to after saving a card; client only. */
export function pathHere(): string {
  return window.location.pathname + window.location.search;
}

const LOCALES: readonly HostedLocale[] = ['en', 'ms', 'zh'];
export function hostedLocale(locale: string): HostedLocale {
  return LOCALES.find(l => l === locale) ?? 'en';
}

/**
 * The save-a-card flow shared by the manage-card page and the checkout: `POST Card/setup` → Airwallex's hosted page
 * (a full redirect; or the fake test form when env=fake) → back on `/payment-methods?setup=<id>`, where the
 * <CardReturn/> finishes it. Nothing here survives the redirect: the caller reads the result on the return page.
 * Pair with <CardEntryPanel/>, which shows the full-screen "opening the secure card page" state (<CardLoadingScreen/>,
 * from the press until the browser has left) and the fake form. One setup per press: a press while busy is ignored.
 */
export function useCardSave({
  env,
  api,
  navigate = url => window.location.assign(url),
  loadSdk = loadAirwallexSdk,
}: {
  env: AirwallexEnv;
  api?: CardApi;
  /** leaves the site (tests replace it) */
  navigate?: (url: string) => void;
  /** loads the Airwallex SDK for the hosted hand-over (tests replace it) */
  loadSdk?: () => Promise<AirwallexSdk>;
}) {
  const t = useTranslations('cards');
  const locale = hostedLocale(useLocale());
  const [client] = useState<CardApi>(() => api ?? cardApi());
  const [phase, setPhase] = useState<SavePhase>('idle');
  // the phase as of now (state lags a render behind): the guard that makes one press = one setup
  const phaseRef = useRef<SavePhase>('idle');
  function go(event: SaveEvent) {
    phaseRef.current = nextPhase(phaseRef.current, event);
    setPhase(phaseRef.current);
  }
  const [setup, setSetup] = useState<CardSetup | null>(null);
  const [next, setNext] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [fakeLast4, setFakeLast4] = useState<string>(FAKE_CARDS[0]);
  const [fakeBrand, setFakeBrand] = useState<string>(FAKE_BRANDS[0]);
  // bumped by reset(): a Card/setup answer that arrives after the customer switched away is ignored, not acted on
  const generation = useRef(0);

  function reset() {
    generation.current += 1;
    setSetup(null);
    go('reset');
  }

  // Back from Airwallex (browser back / the back-forward cache) lands on this page frozen on "opening": restore it,
  // and say so (the customer pressed Add a card and nothing was saved)
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted || !showsOpeningScreen(phaseRef.current)) return;
      generation.current += 1;
      setError(t('errors.returned'));
      go('restored');
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [t]);
  // the redirect was handed over but the browser never left: do not trap the customer behind the loading screen
  useEffect(() => {
    if (phase !== 'redirected') return;
    const timer = setTimeout(() => {
      if (phaseRef.current !== 'redirected') return;
      generation.current += 1;
      setError(t('errors.sdk'));
      go('failed');
    }, REDIRECT_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [phase, t]);

  /** zinc's own English line, except for the daily card-try limit: that one says WHEN to come back, in local time. */
  function setupMessage(p: Failure): string {
    if (!isSetupLimit(p)) return problemMessage(p);
    const at = setupLimitRetryAt(p);
    return at ? t('errors.setupLimit', { when: formatRetryAt(at, locale) }) : t('errors.setupLimitSoon');
  }

  /** `back`: the same-site path to offer on the return page ("continue booking"). */
  async function begin(back?: string) {
    if (!canPress(phaseRef.current)) return;
    setError('');
    go('press');
    setNext(back);
    const mine = ++generation.current;
    const r = await client.setup(t('errors.setup'));
    if (mine !== generation.current) return;
    if (!r.ok) {
      setError(setupMessage(r.problem));
      go('failed');
      return;
    }
    if (env === 'fake') {
      setSetup(r.data);
      go('ready');
      return;
    }
    // stays on the full-screen "opening" state until the browser has left for Airwallex
    const sent = await redirectToHostedPage(
      r.data,
      { origin: window.location.origin, env, locale, next: back },
      { sdk: t('errors.sdk'), create: t('errors.create') },
      loadSdk,
    );
    if (mine !== generation.current) return;
    if (!sent.ok) {
      setError(problemMessage(sent.problem));
      go('failed');
      return;
    }
    go('sent');
  }

  /** env=fake: confirm the intent with the chosen test card, then come back like the real redirect does. */
  async function save() {
    if (!setup || env !== 'fake' || phaseRef.current !== 'entering') return;
    setError('');
    go('submit');
    const done = await confirmFakeIntent(setup, fakeLast4, fakeBrand, {
      sdk: t('errors.sdk'),
      create: t('errors.create'),
    });
    if (!done.ok) {
      setError(problemMessage(done.problem));
      go('rejected');
      return;
    }
    navigate(returnUrls(window.location.origin, setup.setupId, next).successUrl);
  }

  return {
    env,
    sdkEnv: sdkEnv(env),
    api: client,
    phase,
    error,
    setError,
    fakeLast4,
    setFakeLast4,
    fakeBrand,
    setFakeBrand,
    begin,
    save,
    reset,
  };
}

export type CardSave = ReturnType<typeof useCardSave>;
