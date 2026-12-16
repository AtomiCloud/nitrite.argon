'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { problemMessage } from '@/lib/api/problem';
import { sdkEnv, type AirwallexEnv } from '@/lib/env.shared';
import { cardApi, type CardApi } from './api';
import { airwallexEntry, fakeEntry, FAKE_CARDS, type AirwallexSdk, type CardEntry } from './consent';
import type { CardSetup, SavedCard } from './model';
import { finishSetup } from './save-flow';

export type SavePhase = 'idle' | 'preparing' | 'entering' | 'saving';

export const ELEMENT_ID = 'awx-card-element';
export const FAKE_BRANDS = ['visa', 'mastercard', 'amex'] as const;

/**
 * The save-a-card flow shared by the manage-card page and the checkout (CARD-V1 6.2, 6.3):
 * `POST Card/setup` → the Airwallex card element (or the fake test form) with 3DS → consent →
 * `POST Card/setup/{id}/complete` → wait for Active. The caller owns what happens after a save (`onSaved`).
 * Pair with <CardEntryPanel/>, which renders the form this hook drives.
 */
export function useCardSave({
  env,
  api,
  onSaved,
}: {
  env: AirwallexEnv;
  api?: CardApi;
  /** the card zinc now reports Active; the flow is already reset to idle */
  onSaved: (card: SavedCard) => void;
}) {
  const t = useTranslations('cards');
  const [client] = useState<CardApi>(() => api ?? cardApi());
  const [phase, setPhase] = useState<SavePhase>('idle');
  const [setup, setSetup] = useState<CardSetup | null>(null);
  const [entry, setEntry] = useState<CardEntry | null>(null);
  const [error, setError] = useState('');
  const [fakeLast4, setFakeLast4] = useState<string>(FAKE_CARDS[0]);
  const [fakeBrand, setFakeBrand] = useState<string>(FAKE_BRANDS[0]);
  // bumped by reset(): a Card/setup answer that arrives after the customer switched away is ignored, not shown
  const generation = useRef(0);
  const entryRef = useRef<CardEntry | null>(null);
  useEffect(() => {
    entryRef.current = entry;
  }, [entry]);

  // the real Airwallex card element is mounted once its container is in the page
  useEffect(() => {
    if (phase !== 'entering' || env === 'fake' || !setup) return;
    let active = true;
    (async () => {
      try {
        const mod = await import('airwallex-payment-elements');
        const sdk = await mod.default.loadAirwallex({ env: sdkEnv(env) });
        if (!sdk) throw new Error('sdk');
        const made = airwallexEntry(sdk as unknown as AirwallexSdk, sdkEnv(env), `#${ELEMENT_ID}`, {
          sdk: t('errors.sdk'),
          create: t('errors.create'),
        });
        if (!active) {
          if (made.ok) made.data.destroy();
          return;
        }
        if (!made.ok) throw new Error(made.problem.message);
        setEntry(made.data);
      } catch {
        if (!active) return;
        setError(t('errors.sdk'));
        setPhase('idle');
      }
    })();
    return () => {
      active = false;
    };
  }, [phase, env, setup, t]);

  useEffect(() => () => entryRef.current?.destroy(), []);

  function reset() {
    generation.current += 1;
    entry?.destroy();
    setEntry(null);
    setSetup(null);
    setPhase('idle');
  }

  async function begin() {
    setError('');
    setPhase('preparing');
    const mine = ++generation.current;
    const r = await client.setup(t('errors.setup'));
    if (mine !== generation.current) return;
    if (!r.ok) {
      setError(problemMessage(r.problem));
      setPhase('idle');
      return;
    }
    setSetup(r.data);
    setPhase('entering');
  }

  async function save() {
    if (!setup) return;
    const source =
      env === 'fake' ? fakeEntry(fakeLast4, fakeBrand, { sdk: t('errors.sdk'), create: t('errors.create') }) : entry;
    if (!source) return;
    setError('');
    setPhase('saving');
    const consent = await source.createConsent(setup);
    if (!consent.ok) {
      setError(problemMessage(consent.problem));
      setPhase('entering');
      return;
    }
    const done = await finishSetup(client, setup.setupId, consent.data, {
      complete: t('errors.complete'),
      poll: t('errors.poll'),
      notActive: t('errors.notActive'),
      timeout: t('errors.timeout'),
    });
    if (!done.ok) {
      setError(problemMessage(done.problem));
      // the consent is spent: ask for a fresh setup before another try
      reset();
      return;
    }
    reset();
    onSaved(done.data);
  }

  return {
    env,
    api: client,
    phase,
    entry,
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
