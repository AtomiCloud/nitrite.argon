import { USERNAME_MAX, usernameErrors } from './username';

/**
 * A username for a first-time sign-in that skipped the /register form, derived from the Logto profile. zinc's rule
 * (see ./username.ts): lowercase letters, digits and single dashes, starting with a letter, no trailing dash.
 */
const BASE_MAX = 32;
const FALLBACK = 'seal';

/** Letters, digits and single dashes only; diacritics folded; leading digits/dashes and trailing dashes dropped. */
export function sanitizeUsername(raw: string | null | undefined): string {
  if (!raw) return '';
  const folded = raw
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+/, '');
  return folded.slice(0, BASE_MAX).replace(/-+$/, '');
}

/** The part of an email before the "@", without a "+tag". */
function emailLocalPart(email: string | null | undefined): string {
  if (!email) return '';
  const local = email.split('@')[0] ?? '';
  return local.split('+')[0] ?? '';
}

/** The first usable name: the Logto display name, else the email's local part, else a neutral word. */
export function baseUsername(identity: { name?: string | null; email?: string | null }): string {
  return sanitizeUsername(identity.name) || sanitizeUsername(emailLocalPart(identity.email)) || FALLBACK;
}

/**
 * The names to try, in order: the base, then base-2 … base-N, then base with a random suffix (for a very popular
 * name). Every candidate satisfies zinc's rule; the suffix keeps it under the length cap.
 */
export function usernameCandidates(base: string, opts: { numbered?: number; random?: () => string } = {}): string[] {
  const numbered = opts.numbered ?? 8;
  const random = opts.random ?? (() => Math.random().toString(36).slice(2, 6).padEnd(4, '0'));
  const out = [base];
  for (let n = 2; n <= numbered; n++) out.push(`${base}-${n}`);
  out.push(`${base}-${random()}`.slice(0, USERNAME_MAX));
  // a candidate that somehow breaks the rule is never offered to zinc
  return out.filter(c => usernameErrors(c).length === 0);
}
