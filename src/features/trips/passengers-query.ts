/** URL for the passengers filters (argon: ?userId=&search=, here without the empty ones). */
export function passengersHref(f: { userId: string; search: string }): string {
  const p = new URLSearchParams();
  if (f.userId) p.set('userId', f.userId);
  if (f.search) p.set('search', f.search);
  const q = p.toString();
  return q ? `/passengers?${q}` : '/passengers';
}
