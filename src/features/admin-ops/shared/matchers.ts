import { CalendarDateTime, fromDate, toZoned } from '@internationalized/date';
import { SINGAPORE_TIME_ZONE } from '@/lib/time/singapore';

/**
 * Slot matchers shared by discounts and cost policies: each condition is
 * optional (a switch), and a booking must match every enabled one. The draft
 * is plain data so the dialogs can keep it in state; `validateMatchers` and
 * `buildMatchers` are pure (ports of argon SlotMatchers.svelte validate/build).
 *
 * Lead time is the one dimension that differs: cost policies use "under N
 * hours" (late purchases), discounts "at least N hours" (early purchases).
 * The caller maps `lead` onto its own request field.
 */
export interface MatcherDraft {
  useDate: boolean;
  /** local-midnight Date of the chosen calendar day */
  date: Date | undefined;
  useTime: boolean;
  time: string | undefined;
  useDay: boolean;
  day: string | undefined;
  useDirection: boolean;
  direction: string | undefined;
  useLead: boolean;
  lead: string | undefined;
  useEffective: boolean;
  effectiveDate: Date | undefined;
  effectiveTime: string | undefined;
  useExpiry: boolean;
  expiryDate: Date | undefined;
  expiryTime: string | undefined;
}

export type MatcherErrorKey =
  | 'dateMissing'
  | 'timeMissing'
  | 'dayMissing'
  | 'directionMissing'
  | 'leadMissing'
  | 'effectiveMissing'
  | 'expiryMissing'
  | 'windowOrder';

export interface MatcherSeed {
  matchDate?: string | null;
  matchTime?: string | null;
  matchDayOfWeek?: string | null;
  matchDirection?: string | null;
  /** lead hours, whichever field the caller uses */
  lead?: number | null;
  effectiveAt?: string | null;
  expiresAt?: string | null;
}

export interface MatcherValues {
  matchDate: string | null;
  matchTime: string | null;
  matchDayOfWeek: string | null;
  matchDirection: string | null;
  lead: number | null;
  effectiveAt: string | null;
  expiresAt: string | null;
}

/** zinc dd-MM-yyyy -> local-midnight Date; undefined when empty or malformed. */
export function fromZincDate(zinc: string | null | undefined): Date | undefined {
  if (zinc == null || zinc === '') return undefined;
  const [d, m, y] = zinc.split('-').map(x => parseInt(x, 10));
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

export function toZincDate(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
}

/**
 * Policy zone for discount/cost boundaries. The calendar day and HH:mm the admin
 * picks are Singapore wall-clock, whatever zone their browser or the server is in.
 */
export const POLICY_TIME_ZONE = SINGAPORE_TIME_ZONE;

/** calendar day (its Y-M-D fields) + HH:mm:ss in the policy zone -> UTC instant (ISO). */
export function toIso(d: Date, time: string | undefined): string {
  const [h, m] = (time ?? '00:00:00').split(':').map(x => parseInt(x, 10));
  const wall = new CalendarDateTime(d.getFullYear(), d.getMonth() + 1, d.getDate(), h || 0, m || 0, 0, 0);
  return toZoned(wall, POLICY_TIME_ZONE).toDate().toISOString();
}

/** UTC instant -> policy-zone calendar day (as a floating local Date) + HH:mm:00 (seconds dropped, as argon). */
export function isoToParts(iso: string | null | undefined): { date: Date; time: string } | undefined {
  if (iso == null || iso === '') return undefined;
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return undefined;
  const z = fromDate(instant, POLICY_TIME_ZONE);
  const hh = String(z.hour).padStart(2, '0');
  const mm = String(z.minute).padStart(2, '0');
  return { date: new Date(z.year, z.month - 1, z.day), time: `${hh}:${mm}:00` };
}

export function emptyMatchers(): MatcherDraft {
  return {
    useDate: false,
    date: undefined,
    useTime: false,
    time: undefined,
    useDay: false,
    day: undefined,
    useDirection: false,
    direction: undefined,
    useLead: false,
    lead: undefined,
    useEffective: false,
    effectiveDate: undefined,
    effectiveTime: undefined,
    useExpiry: false,
    expiryDate: undefined,
    expiryTime: undefined,
  };
}

export function seedMatchers(seed: MatcherSeed | null | undefined): MatcherDraft {
  if (seed == null) return emptyMatchers();
  const date = fromZincDate(seed.matchDate);
  const eff = isoToParts(seed.effectiveAt);
  const exp = isoToParts(seed.expiresAt);
  return {
    useDate: date != null,
    date,
    useTime: !!seed.matchTime,
    time: seed.matchTime || undefined,
    useDay: !!seed.matchDayOfWeek,
    day: seed.matchDayOfWeek || undefined,
    useDirection: !!seed.matchDirection,
    direction: seed.matchDirection || undefined,
    useLead: seed.lead != null,
    lead: seed.lead != null ? String(seed.lead) : undefined,
    useEffective: eff != null,
    effectiveDate: eff?.date,
    effectiveTime: eff?.time,
    useExpiry: exp != null,
    expiryDate: exp?.date,
    expiryTime: exp?.time,
  };
}

export function validateMatchers(m: MatcherDraft): MatcherErrorKey[] {
  const errs: MatcherErrorKey[] = [];
  if (m.useDate && m.date == null) errs.push('dateMissing');
  if (m.useTime && m.time == null) errs.push('timeMissing');
  if (m.useDay && m.day == null) errs.push('dayMissing');
  if (m.useDirection && m.direction == null) errs.push('directionMissing');
  if (m.useLead && m.lead == null) errs.push('leadMissing');
  if (m.useEffective && m.effectiveDate == null) errs.push('effectiveMissing');
  if (m.useExpiry && m.expiryDate == null) errs.push('expiryMissing');
  const eff = m.useEffective && m.effectiveDate != null ? toIso(m.effectiveDate, m.effectiveTime) : null;
  const exp = m.useExpiry && m.expiryDate != null ? toIso(m.expiryDate, m.expiryTime) : null;
  if (eff != null && exp != null && new Date(eff).getTime() >= new Date(exp).getTime()) errs.push('windowOrder');
  return errs;
}

export function buildMatchers(m: MatcherDraft): MatcherValues {
  return {
    matchDate: m.useDate && m.date != null ? toZincDate(m.date) : null,
    matchTime: m.useTime ? (m.time ?? null) : null,
    matchDayOfWeek: m.useDay ? (m.day ?? null) : null,
    matchDirection: m.useDirection ? (m.direction ?? null) : null,
    lead: m.useLead && m.lead && /^\d+$/.test(m.lead) ? parseInt(m.lead, 10) : null,
    effectiveAt: m.useEffective && m.effectiveDate != null ? toIso(m.effectiveDate, m.effectiveTime) : null,
    expiresAt: m.useExpiry && m.expiryDate != null ? toIso(m.expiryDate, m.expiryTime) : null,
  };
}
