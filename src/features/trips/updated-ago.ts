/**
 * "just now", "12 seconds ago", "3 minutes ago": how long since the queue position was fetched (Mobbin ref: Fly Delta's
 * live-status banner). Coarse on purpose: it is re-read every few seconds, not every frame.
 */
export function updatedAgo(seconds: number, locale: string): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const s = Math.max(0, Math.round(seconds));
  if (s < 5) return rtf.format(0, 'second');
  if (s < 60) return rtf.format(-s, 'second');
  const m = Math.floor(s / 60);
  if (m < 60) return rtf.format(-m, 'minute');
  return rtf.format(-Math.floor(m / 60), 'hour');
}
