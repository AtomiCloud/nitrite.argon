/** dd-MM-yyyy for the Singapore day `offset` days from today. */
export function sgtDate(offset: number): string {
  const s = new Date(Date.now() + 8 * 3600_000 + offset * 86_400_000);
  const dd = String(s.getUTCDate()).padStart(2, '0');
  const mm = String(s.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${s.getUTCFullYear()}`;
}
