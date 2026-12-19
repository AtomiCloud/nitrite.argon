import { useTranslations } from 'next-intl';
import { BOOKING_STATUSES } from './status';

// Use the same label widths and wrapping in the loading and interactive rows.
// Longer translations can add a line even on desktop.
export const statusRow = '-mx-4 flex gap-2 px-4 py-1 sm:mx-0 sm:flex-wrap sm:gap-x-1.5 sm:px-0';
export const statusItem =
  'inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap sm:px-2.5';

export function useStatusOptions() {
  const t = useTranslations('status.booking');
  const filters = useTranslations('trips.filters');
  return [{ value: '', label: filters('statusAll') }, ...BOOKING_STATUSES.map(value => ({ value, label: t(value) }))];
}
