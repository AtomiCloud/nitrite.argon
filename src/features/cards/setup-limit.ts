import type { Failure } from '@/lib/api/problem';

/** zinc's code for "too many card tries today" (HTTP 429 on `POST Card/setup`). */
export const SETUP_LIMIT = 'setup_limit';

/** When zinc says the customer may add a card again, or null when this is not that refusal / it named no usable time. */
export function setupLimitRetryAt(p: Pick<Failure, 'payload'>): Date | null {
  if (p.payload?.type !== 'cardRefusal' || p.payload.code !== SETUP_LIMIT) return null;
  const at = p.payload.retryAt ? new Date(p.payload.retryAt) : null;
  return at !== null && Number.isFinite(at.getTime()) ? at : null;
}

/** True for zinc's setup-limit refusal, with or without a retry time. */
export const isSetupLimit = (p: Pick<Failure, 'payload'>): boolean =>
  p.payload?.type === 'cardRefusal' && p.payload.code === SETUP_LIMIT;

/**
 * The moment as the customer reads it, in THEIR time zone (the browser's unless a zone is given): the time of day,
 * plus the date when it is not today ("3:42 pm", or "Dec 20, 3:42 pm"), in the page language.
 */
export function formatRetryAt(exact: Date, locale: string, now: Date = new Date(), timeZone?: string): string {
  // shown to the minute, so round UP: at the minute we print, the limit is already gone (never promise 9:41 for 9:41:59)
  const at = new Date(Math.ceil(exact.getTime() / 60_000) * 60_000);
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(d);
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(at);
  if (day(at) === day(now)) return time;
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone }).format(at);
  return `${date}, ${time}`;
}
