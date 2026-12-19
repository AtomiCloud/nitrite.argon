import { addMonths } from 'date-fns';
// zod/mini: the passenger form validates in the browser; the mini build tree-shakes to the checks used here
import { z } from 'zod/mini';

/** Messages come from the `bookings.purchase` catalog so errors follow the language. */
export interface PassengerMessages {
  fullNameMin: string;
  fullNameMax: string;
  fullNameRegex: string;
  passportNumberRegex: string;
  passportNumberMin: string;
  passportNumberMax: string;
  passportExpiryMin: string;
  gender: string;
}

/** Same rules as argon's purchase page (and zinc's passenger validation). */
export const FULL_NAME_PATTERN = /^[a-zA-Z @./',\-`*]+$/;
export const PASSPORT_PATTERN = /^([a-zA-Z0-9]+)$/;

/** Passport must be valid 6 months after the travel date (KTMB rule). */
export function minPassportExpiry(travelDate: Date): Date {
  return addMonths(travelDate, 6);
}

export function passengerSchema(travelDate: Date, m: PassengerMessages) {
  return z.object({
    fullName: z
      .string()
      .check(
        z.minLength(1, m.fullNameMin),
        z.maxLength(512, m.fullNameMax),
        z.regex(FULL_NAME_PATTERN, m.fullNameRegex),
      ),
    gender: z.enum(['M', 'F'], { error: m.gender }),
    passportNumber: z
      .string()
      .check(
        z.regex(PASSPORT_PATTERN, m.passportNumberRegex),
        z.minLength(1, m.passportNumberMin),
        z.maxLength(20, m.passportNumberMax),
      ),
    passportExpiry: z.date().check(z.gte(minPassportExpiry(travelDate), m.passportExpiryMin)),
  });
}

export type PassengerInput = z.infer<ReturnType<typeof passengerSchema>>;
export type PassengerField = keyof PassengerInput;

export interface PassengerDraft {
  fullName: string;
  gender: string;
  passportNumber: string;
  passportExpiry: Date | null;
}

/** First error message per field, for the fields that failed. */
export function validatePassenger(
  draft: PassengerDraft,
  travelDate: Date,
  m: PassengerMessages,
): { ok: true; value: PassengerInput } | { ok: false; errors: Partial<Record<PassengerField, string>> } {
  const r = passengerSchema(travelDate, m).safeParse({ ...draft, passportExpiry: draft.passportExpiry ?? undefined });
  if (r.success) return { ok: true, value: r.data };
  const errors: Partial<Record<PassengerField, string>> = {};
  for (const issue of r.error.issues) {
    const k = issue.path[0] as PassengerField;
    if (k === 'passportExpiry' && draft.passportExpiry == null) {
      errors[k] ??= m.passportExpiryMin;
      continue;
    }
    errors[k] ??= issue.message;
  }
  return { ok: false, errors };
}

/** zinc wire format for passenger dates. */
export function toZincDateString(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

export function fromZincDateString(s: string | null | undefined): Date | null {
  if (!s) return null;
  const [d, m, y] = s.split('-').map(Number);
  if (!d || !m || !y) return null;
  return new Date(y, m - 1, d);
}
