import { createTranslator } from 'next-intl';
import en from '@/lib/i18n/locales/en.json';
import zh from '@/lib/i18n/locales/zh.json';
import ms from '@/lib/i18n/locales/ms.json';
const catalogs = { en, zh, ms };
export const messages = (locale: keyof typeof catalogs) => {
  const t = createTranslator({ locale, messages: catalogs[locale] });
  return (key: string, values?: Record<string, string | number>) => t(key as Parameters<typeof t>[0], values);
};
