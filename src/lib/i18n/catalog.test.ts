import { describe, expect, it } from 'vitest';
import { GROUP_CATALOGS, mergeCatalogs, messagesFor, publicMessages } from '@/i18n/messages';
import en from './locales/en.json';
import ms from './locales/ms.json';
import zh from './locales/zh.json';

// Replaces argon's scripts/i18n-check.mjs: en is the source of truth and
// zh/ms must carry exactly the same key set, for the shared catalog AND for
// every page group's own catalog.
function flatten(obj: Record<string, unknown>, prefix = '', out: string[] = []): string[] {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      flatten(value as Record<string, unknown>, path, out);
    } else {
      out.push(path);
    }
  }
  return out.sort();
}

const merged = {
  en: mergeCatalogs(en, GROUP_CATALOGS.en),
  zh: mergeCatalogs(zh, GROUP_CATALOGS.zh),
  ms: mergeCatalogs(ms, GROUP_CATALOGS.ms),
};

describe('i18n catalogs', () => {
  const enKeys = flatten(merged.en);

  it.each([
    ['zh', merged.zh],
    ['ms', merged.ms],
  ])('%s has exactly the en key set', (_name, catalog) => {
    // Arrange: the table row is the arrangement
    // Act
    const keys = flatten(catalog);
    // Assert
    expect(keys.filter(k => !enKeys.includes(k))).toEqual([]);
    expect(enKeys.filter(k => !keys.includes(k))).toEqual([]);
  });

  it('never hardcodes the old brand name', () => {
    // Arrange
    const catalogs = Object.values(merged);
    // Act
    const serialized = catalogs.map(catalog => JSON.stringify(catalog));
    // Assert
    for (const json of serialized) {
      expect(json).not.toMatch(/BunnyBooker|Nitroso/);
    }
  });

  it('rejects a group namespace that clashes with another', () => {
    // Arrange: inputs are inline
    // Act
    const merge = () => mergeCatalogs({ a: {} }, [{ b: {} }, { a: {} }]);
    // Assert
    expect(merge).toThrow(/defined twice/);
  });
});

it.each(['en', 'ms', 'zh'] as const)('%s sends visitors only the public controls and the Priority label', locale => {
  const catalog = messagesFor(locale);
  const payload = publicMessages(catalog);
  expect(payload.landing).toEqual({ hero: catalog.landing.hero });
  expect(payload.bookingActions).toEqual({ priority: { badge: catalog.bookingActions.priority.badge } });
  // the landing hero's travel-direction toggle: BunnyBooker's four route names, not the rest of that page
  expect(payload.schedules).toEqual({
    woodlandsToJb: catalog.schedules.woodlandsToJb,
    woodlandsToJbSentral: catalog.schedules.woodlandsToJbSentral,
    jbToWoodlands: catalog.schedules.jbToWoodlands,
    jbSentralToWoodlands: catalog.schedules.jbSentralToWoodlands,
  });
  for (const ns of ['admin', 'bookings', 'status', 'trips', 'insights', 'money', 'purchase']) {
    expect(payload).not.toHaveProperty(ns);
  }
  expect(payload.shell).toEqual(catalog.shell);
});
