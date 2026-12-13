/** yyyy-MM-dd (what <input type=date> speaks) → dd-MM-yyyy (zinc's wire format). */
export function toZincDateString(iso: string): string | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
