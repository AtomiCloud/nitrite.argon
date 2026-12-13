import { describe, expect, it } from 'vitest';
import { GROUP_CATALOGS, mergeCatalogs } from '@/i18n/messages';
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
    const keys = flatten(catalog);
    expect(keys.filter(k => !enKeys.includes(k))).toEqual([]);
    expect(enKeys.filter(k => !keys.includes(k))).toEqual([]);
  });

  it('never hardcodes the old brand name', () => {
    for (const catalog of Object.values(merged)) {
      expect(JSON.stringify(catalog)).not.toMatch(/BunnyBooker|Nitroso/);
    }
  });

  it('rejects a group namespace that clashes with another', () => {
    expect(() => mergeCatalogs({ a: {} }, [{ b: {} }, { a: {} }])).toThrow(/defined twice/);
  });
});
