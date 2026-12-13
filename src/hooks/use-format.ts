'use client';
import { useLocale } from 'next-intl';
import { useMemo } from 'react';
import {
  formatCalendarDate,
  formatClockTime,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
} from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';

/** The argon format helpers, bound to the active locale. */
export function useFormat() {
  const locale = useLocale() as SupportedLocale;
  return useMemo(
    () => ({
      locale,
      money: (v: number) => formatMoney(v, locale),
      number: (v: number, o?: Intl.NumberFormatOptions) => formatNumber(v, locale, o),
      clock: (time: string, o?: Intl.DateTimeFormatOptions) => formatClockTime(time, locale, o),
      calendarDate: (d: Date, o?: Intl.DateTimeFormatOptions) => formatCalendarDate(d, locale, o),
      date: (d: Date | string | number, o?: Intl.DateTimeFormatOptions) => formatDate(d, locale, o),
      dateTime: (d: Date | string | number, o?: Intl.DateTimeFormatOptions) => formatDateTime(d, locale, o),
    }),
    [locale],
  );
}
