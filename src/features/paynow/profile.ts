import type { PayNowProfile } from './model';

/**
 * The same rules zinc applies on write (Domain/PayNow/Model.cs), so a mistake is caught before the request. zinc stays
 * the authority: what it normalised is what is stored, and what is shown afterwards.
 */

/** +65XXXXXXXX, or null when it is not a Singapore mobile (8 digits starting 8 or 9, optional 65 / +65). */
export function normalisePhone(raw: string): string | null {
  const s = raw.replace(/[\s-]/g, '');
  const m = /^(?:\+?65)?([89]\d{7})$/.exec(s);
  return m ? `+65${m[1]}` : null;
}

// zinc validates the NFC form of the name (a letter and its combining mark count once)
const NAME_CHARS = /^[\p{L}\p{M} .,'\-/@()]+$/u;

/** The legal name trimmed and with runs of spaces collapsed, or null when zinc would refuse it. */
export function normaliseLegalName(raw: string): string | null {
  const s = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  const len = [...s].length;
  if (len < 2 || len > 140) return null;
  if (!NAME_CHARS.test(s) || !/\p{L}/u.test(s)) return null;
  return s;
}

export type ProfileErrors = { legalName?: true; phone?: true };

export function validateProfile(
  legalName: string,
  phone: string,
): { ok: true; profile: PayNowProfile } | { ok: false; errors: ProfileErrors } {
  const name = normaliseLegalName(legalName);
  const mobile = normalisePhone(phone);
  if (name != null && mobile != null) return { ok: true, profile: { legalName: name, phone: mobile } };
  return {
    ok: false,
    errors: { ...(name == null ? { legalName: true } : {}), ...(mobile == null ? { phone: true } : {}) },
  };
}

/** "+65 9123 4567" for display. */
export function formatPhone(phone: string): string {
  const m = /^\+65(\d{4})(\d{4})$/.exec(phone);
  return m ? `+65 ${m[1]} ${m[2]}` : phone;
}
