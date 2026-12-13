'use server';
import { cookies } from 'next/headers';
import { isSupportedLocale, LOCALE_COOKIE } from '@/lib/i18n/resolve';

/** Persist the language choice (1 year), like argon's picker cookie. */
export async function setLocaleCookie(locale: string): Promise<void> {
  if (!isSupportedLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: '/', maxAge: 31_536_000, sameSite: 'lax' });
}
