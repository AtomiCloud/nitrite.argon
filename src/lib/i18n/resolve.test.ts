import { describe, it, expect } from 'vitest';
import { negotiateLocale, isSupportedLocale, SUPPORTED_LOCALES, DEFAULT_LOCALE } from './resolve';

describe('SUPPORTED_LOCALES / DEFAULT_LOCALE', () => {
  it('exposes exactly en, zh, ms', () => {
    // Arrange: inputs are inline
    // Act
    const locales = [...SUPPORTED_LOCALES];
    // Assert
    expect(locales).toEqual(['en', 'zh', 'ms']);
  });

  it('defaults to en', () => {
    // Arrange: inputs are inline
    // Act
    const locale = DEFAULT_LOCALE;
    // Assert
    expect(locale).toBe('en');
  });
});

describe('isSupportedLocale', () => {
  it.each(['en', 'zh', 'ms'])('accepts %s', l => {
    // Arrange: the table row is the arrangement
    // Act
    const supported = isSupportedLocale(l);
    // Assert
    expect(supported).toBe(true);
  });

  it.each(['fr', 'EN', 'zh-CN', '', null, undefined])('rejects %s', l => {
    // Arrange: the table row is the arrangement
    // Act
    const supported = isSupportedLocale(l as string);
    // Assert
    expect(supported).toBe(false);
  });
});

describe('negotiateLocale — cookie precedence', () => {
  it('a valid supported cookie wins over Accept-Language', () => {
    // Arrange: inputs are inline
    // Act
    const zhCookie = negotiateLocale({ cookie: 'zh', acceptLanguage: 'ms' });
    const msCookie = negotiateLocale({ cookie: 'ms', acceptLanguage: 'en' });
    const enCookie = negotiateLocale({ cookie: 'en', acceptLanguage: 'zh' });
    // Assert
    expect(zhCookie).toBe('zh');
    expect(msCookie).toBe('ms');
    expect(enCookie).toBe('en');
  });

  it('a tampered/unsupported cookie falls back to en and does NOT defer to Accept-Language', () => {
    // Arrange: inputs are inline
    // Act
    const unknownCookie = negotiateLocale({ cookie: 'xx', acceptLanguage: 'zh' });
    const scriptSubtagCookie = negotiateLocale({ cookie: 'zh-Hans', acceptLanguage: 'zh' });
    const unsupportedCookie = negotiateLocale({ cookie: 'fr', acceptLanguage: 'ms,zh' });
    // Assert
    expect(unknownCookie).toBe('en');
    expect(scriptSubtagCookie).toBe('en');
    expect(unsupportedCookie).toBe('en');
  });
});

describe('negotiateLocale — Accept-Language best match', () => {
  it('matches a direct supported tag', () => {
    // Arrange: inputs are inline
    // Act
    const zh = negotiateLocale({ acceptLanguage: 'zh' });
    const ms = negotiateLocale({ acceptLanguage: 'ms' });
    const en = negotiateLocale({ acceptLanguage: 'en' });
    // Assert
    expect(zh).toBe('zh');
    expect(ms).toBe('ms');
    expect(en).toBe('en');
  });

  it('collapses region/script subtags to the primary subtag', () => {
    // Arrange: inputs are inline
    // Act
    const region = negotiateLocale({ acceptLanguage: 'zh-CN' });
    const script = negotiateLocale({ acceptLanguage: 'zh-Hans' });
    const scriptAndRegion = negotiateLocale({ acceptLanguage: 'zh-Hant-TW' });
    const usEnglish = negotiateLocale({ acceptLanguage: 'en-US' });
    const malaysian = negotiateLocale({ acceptLanguage: 'ms-MY' });
    // Assert
    expect(region).toBe('zh');
    expect(script).toBe('zh');
    expect(scriptAndRegion).toBe('zh');
    expect(usEnglish).toBe('en');
    expect(malaysian).toBe('ms');
  });

  it('honors quality values, picking the highest-quality supported locale', () => {
    // Arrange: inputs are inline
    // de is unsupported and highest, zh is next supported
    // Act
    const zhNext = negotiateLocale({ acceptLanguage: 'de;q=1.0,zh;q=0.8,en;q=0.5' });
    const msHigher = negotiateLocale({ acceptLanguage: 'en;q=0.3,ms;q=0.9' });
    // Assert
    expect(zhNext).toBe('zh');
    expect(msHigher).toBe('ms');
  });

  it('skips q=0 (not acceptable) entries', () => {
    // Arrange: inputs are inline
    // zh explicitly rejected; falls through to en
    // Act
    const locale = negotiateLocale({ acceptLanguage: 'zh;q=0,en;q=0.1' });
    // Assert
    expect(locale).toBe('en');
  });

  it('skips unsupported tags and matches the first supported one in priority order', () => {
    // Arrange: inputs are inline
    // Act
    const locale = negotiateLocale({ acceptLanguage: 'fr-FR,de-DE,ms-MY' });
    // Assert
    expect(locale).toBe('ms');
  });

  it('falls back to en when no tag matches', () => {
    // Arrange: inputs are inline
    // Act
    const locale = negotiateLocale({ acceptLanguage: 'fr,de,ja' });
    // Assert
    expect(locale).toBe('en');
  });
});

describe('negotiateLocale — defaults', () => {
  it('returns en with no cookie and no header', () => {
    // Arrange: inputs are inline
    // Act
    const noInput = negotiateLocale({});
    const nullInput = negotiateLocale({ cookie: null, acceptLanguage: null });
    const emptyInput = negotiateLocale({ cookie: '', acceptLanguage: '' });
    // Assert
    expect(noInput).toBe('en');
    expect(nullInput).toBe('en');
    expect(emptyInput).toBe('en');
  });
});
