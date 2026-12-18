import { describe, expect, it } from 'vitest';
import adminEn from '../messages/en.json';
import adminMs from '../messages/ms.json';
import adminZh from '../messages/zh.json';
import siteEn from '@/lib/i18n/locales/en.json';
import siteMs from '@/lib/i18n/locales/ms.json';
import siteZh from '@/lib/i18n/locales/zh.json';

// Owner ruling 2026-12-18 (d): once zinc deletes the Logto user on a wipe (prod flag ON), the admin wipe screen
// must stop telling staff to delete the login identity by hand. Ships with the prod-ON step.
const collect = (o: unknown, keys: string[], out: string[] = []): string[] => {
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string' && keys.includes(k)) out.push(v);
      else collect(v, keys, out);
    }
  }
  return out;
};
const KEYS = ['identityReminder', 'wipedBody', 'descopeReminder', 'deletesIdentity'];
const CATALOGS = { en: [adminEn, siteEn], ms: [adminMs, siteMs], zh: [adminZh, siteZh] } as const;
const MANUAL: Record<keyof typeof CATALOGS, RegExp> = {
  en: /still needs to be deleted|cannot do this automatically|also delete the login identity/i,
  ms: /masih perlu dipadam|tidak boleh (berbuat demikian|melakukannya) secara automatik|padam juga|juga padam/i,
  zh: /仍需|无法自动|同时请|还需/,
};
const AUTO: Record<keyof typeof CATALOGS, RegExp> = {
  en: /Logto sign-in account/,
  ms: /akaun log masuk Logto/i,
  zh: /Logto 登录账户/,
};

describe('admin wipe copy: the Logto sign-in account is deleted automatically', () => {
  it.each(Object.keys(CATALOGS) as (keyof typeof CATALOGS)[])('%s', locale => {
    // Arrange
    const [, site] = CATALOGS[locale];
    const texts = [...CATALOGS[locale].flatMap(c => collect(c, KEYS)), site.admin.users.wiped.body];
    // Act
    const manual = texts.filter(t => MANUAL[locale].test(t));
    const auto = texts.filter(t => AUTO[locale].test(t));
    // Assert
    expect(texts.length).toBe(5);
    expect(manual).toEqual([]);
    expect(auto.length).toBe(texts.length);
  });
});
