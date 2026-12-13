import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { LOCALE_COOKIE, negotiateLocale } from '@/lib/i18n/resolve';
import { messagesFor } from './messages';

/**
 * No locale in the URL (same as argon): cookie first, then Accept-Language,
 * then English. See src/lib/i18n/resolve.ts.
 */
export default getRequestConfig(async () => {
  const [c, h] = await Promise.all([cookies(), headers()]);
  const locale = negotiateLocale({
    cookie: c.get(LOCALE_COOKIE)?.value,
    acceptLanguage: h.get('accept-language'),
  });
  return {
    locale,
    messages: messagesFor(locale),
    timeZone: 'Asia/Singapore',
  };
});
