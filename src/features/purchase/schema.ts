import { addMonths } from 'date-fns';
import { z } from 'zod';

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
    fullName: z.string().min(1, m.fullNameMin).max(512, m.fullNameMax).regex(FULL_NAME_PATTERN, m.fullNameRegex),
    gender: z.enum(['M', 'F'], { error: m.gender }),
    passportNumber: z
      .string()
      .regex(PASSPORT_PATTERN, m.passportNumberRegex)
      .min(1, m.passportNumberMin)
      .max(20, m.passportNumberMax),
    passportExpiry: z.date().min(minPassportExpiry(travelDate), m.passportExpiryMin),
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
