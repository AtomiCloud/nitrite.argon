'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { problemMessage } from '@/lib/api/problem';
import { sdkEnv, type AirwallexEnv } from '@/lib/env.shared';
import { cardApi, type CardApi } from './api';
import { confirmFakeIntent, FAKE_CARDS, redirectToHostedPage, returnUrls, type HostedLocale } from './hosted';
import type { CardSetup } from './model';

/** preparing = asking zinc / on the way to Airwallex; entering + saving = the fake test form (env=fake only) */
export type SavePhase = 'idle' | 'preparing' | 'entering' | 'saving';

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
 * Pair with <CardEntryPanel/>, which shows the "taking you to Airwallex" line and the fake form.
 */
export function useCardSave({
  env,
  api,
  navigate = url => window.location.assign(url),
}: {
  env: AirwallexEnv;
  api?: CardApi;
  /** leaves the site (tests replace it) */
  navigate?: (url: string) => void;
}) {
  const t = useTranslations('cards');
  const locale = hostedLocale(useLocale());
  const [client] = useState<CardApi>(() => api ?? cardApi());
  const [phase, setPhase] = useState<SavePhase>('idle');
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
    setPhase('idle');
  }

  /** `back`: the same-site path to offer on the return page ("continue booking"). */
  async function begin(back?: string) {
    setError('');
    setPhase('preparing');
    setNext(back);
    const mine = ++generation.current;
    const r = await client.setup(t('errors.setup'));
    if (mine !== generation.current) return;
    if (!r.ok) {
      setError(problemMessage(r.problem));
      setPhase('idle');
      return;
    }
    if (env === 'fake') {
      setSetup(r.data);
      setPhase('entering');
      return;
    }
    // stays "preparing" while the browser leaves for Airwallex
    const sent = await redirectToHostedPage(
      r.data,
      { origin: window.location.origin, env, locale, next: back },
      { sdk: t('errors.sdk'), create: t('errors.create') },
    );
    if (mine !== generation.current) return;
    if (!sent.ok) {
      setError(problemMessage(sent.problem));
      setPhase('idle');
    }
  }

  /** env=fake: confirm the intent with the chosen test card, then come back like the real redirect does. */
  async function save() {
    if (!setup || env !== 'fake') return;
    setError('');
    setPhase('saving');
    const done = await confirmFakeIntent(setup, fakeLast4, fakeBrand, {
      sdk: t('errors.sdk'),
      create: t('errors.create'),
    });
    if (!done.ok) {
      setError(problemMessage(done.problem));
      setPhase('entering');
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
