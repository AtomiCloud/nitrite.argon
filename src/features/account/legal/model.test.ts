import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { LEGAL_DOCS, keysOf, type LegalDocName } from './model';

type Legal = Record<LegalDocName, Record<string, string>>;
const catalogs: Record<string, Legal> = {
  en: en.legal as unknown as Legal,
  ms: ms.legal as unknown as Legal,
  zh: zh.legal as unknown as Legal,
};

describe.each(Object.keys(LEGAL_DOCS) as LegalDocName[])('legal/%s', doc => {
  const keys = keysOf(LEGAL_DOCS[doc]);

  it('uses each catalog key at most once', () => {
    // Arrange: `keys` is this document's clause list, built once for the block
    // Act
    const duplicates = keys.filter((k, i) => keys.indexOf(k) !== i);
    // Assert
    expect(duplicates).toEqual([]);
  });

  it.each(Object.keys(catalogs))('every key exists in %s', locale => {
    // Arrange: the table row is the arrangement
    // Act
    const notStrings = keys.filter(k => typeof catalogs[locale][doc][k] !== 'string');
    // Assert
    expect(notStrings).toEqual([]);
  });

  it('renders every clause the catalog has (no copy left behind)', () => {
    // Arrange
    // title/dates are rendered by the page shell, not as clauses
    const shell = new Set(['heading', 'effectiveDate', 'lastUpdated']);
    // Act
    const left = Object.keys(catalogs.en[doc]).filter(k => !shell.has(k) && !keys.includes(k));
    // Assert
    expect(left).toEqual([]);
  });
});
