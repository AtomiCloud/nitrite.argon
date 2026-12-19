/**
 * Multi-time trips, pure. One trip lists its own time plus up to `maxSlotsPerLine - 1` others on the same date and
 * direction; we buy the first one that frees up and the customer gets ONE ticket. Everything here is plain data so the
 * cart, the checkout and the tests share one set of rules (zinc stays the authority: SubmitService.cs).
 */
import type { PaymentFeatures } from '@/features/cards/model';

/** What the customer may do with several times, from zinc's Payment/features; null = hidden entirely. */
export interface MultiSlotOffer {
  /** the most times one trip may list, its own included */
  max: number;
  /** "keep us on the same train" may be offered (and is pre-ticked) */
  party: boolean;
}

/** The most times one trip may list, its own included (what the cart store accepts: 2 extra). */
export const MAX_TIMES_PER_TRIP = 3;

export function multiSlotOffer(
  f: Pick<PaymentFeatures, 'multiSlot' | 'partyTogether' | 'maxSlotsPerLine'>,
): MultiSlotOffer | null {
  return f.multiSlot && f.maxSlotsPerLine >= 2
    ? { max: Math.min(MAX_TIMES_PER_TRIP, f.maxSlotsPerLine), party: f.partyTogether }
    : null;
}

/** The slice of a trip these helpers read (a cart line, or the checkout's one trip). */
export interface TripTimes {
  date: string;
  direction: string;
  time: string;
  alternativeTimes?: string[];
}

/** Every time the trip lists, its own first (zinc's `SlotOptions` order: first = first choice). */
export const tripTimes = (t: Pick<TripTimes, 'time' | 'alternativeTimes'>): string[] => [
  t.time,
  ...(t.alternativeTimes ?? []),
];

/** The same times, earliest first: how they are shown ("8:30 · 9:00 · 9:30"). */
export const sortedTimes = (t: Pick<TripTimes, 'time' | 'alternativeTimes'>): string[] => [...tripTimes(t)].sort();

export const isMultiTime = (t: Pick<TripTimes, 'alternativeTimes'>): boolean => (t.alternativeTimes?.length ?? 0) > 0;

/** zinc compares clock times to the second: "09:30" and "09:30:00" are the same departure. */
export const clockKey = (time: string): string => (time.length === 5 ? `${time}:00` : time);

/** Two trips share a departure (zinc: the REQUESTED time sets overlap -> duplicate_line / already_booked). */
export function timesOverlap(a: TripTimes, b: TripTimes): boolean {
  if (a.date !== b.date || a.direction !== b.direction) return false;
  const mine = new Set(tripTimes(a).map(clockKey));
  return tripTimes(b).some(t => mine.has(clockKey(t)));
}

/** Which trips could share a train: the same date, direction and exact time set (only multi-time trips). */
export const timeSetKey = (t: TripTimes): string => [t.date, t.direction, ...sortedTimes(t).map(clockKey)].join('|');

const passportKey = (l: { passenger: { passportNumber: string } }) => l.passenger.passportNumber.trim().toUpperCase();

type PartyLine = TripTimes & { id: string; passenger: { passportNumber: string }; together?: boolean };

/** Groups of 2+ passengers on the same multi-time trip: the ones "Keep us on the same train" is about. */
export function partyGroups<L extends PartyLine>(lines: L[]): L[][] {
  const byKey = new Map<string, L[]>();
  for (const l of lines) {
    if (!isMultiTime(l)) continue;
    const k = timeSetKey(l);
    byKey.set(k, [...(byKey.get(k) ?? []), l]);
  }
  return [...byKey.values()].filter(g => new Set(g.map(passportKey)).size >= 2);
}

/**
 * zinc: the `together` lines of ONE submit must share the same date, direction and time set (party_mismatch), so a
 * payment can keep only one group together: the first one. Any other group is booked independently.
 */
export const togetherGroup = <L extends PartyLine>(lines: L[]): L[] | null => partyGroups(lines)[0] ?? null;

/** The switch of a group: on unless somebody switched it off (it is pre-ticked). */
export const groupTogether = (group: { together?: boolean }[]): boolean => group.every(l => l.together !== false);

/**
 * What goes to zinc: `together: true` only on the lines of a group whose switch is on, and only while zinc offers it;
 * every other line has no `together` at all (zinc's default is false, so a client that sends nothing gets
 * independent bookings).
 */
export function resolveParty<L extends PartyLine>(lines: L[], enabled: boolean): L[] {
  const on = new Set<string>();
  const first = enabled ? togetherGroup(lines) : null;
  if (first != null && groupTogether(first)) for (const l of first) on.add(l.id);
  return lines.map(l => {
    const { together: _drop, ...rest } = l;
    void _drop;
    return (on.has(l.id) ? { ...rest, together: true } : rest) as L;
  });
}

/** Set one group's switch on every one of its lines (the others are untouched). */
export function setGroupTogether<L extends PartyLine>(lines: L[], group: L[], together: boolean): L[] {
  const ids = new Set(group.map(l => l.id));
  return lines.map(l => (ids.has(l.id) ? { ...l, together } : l));
}

/** A time chip on the "other times" sheet. */
export interface TimeChip {
  time: string;
  /** this time's price for the customer; null when the batch price call missed it */
  price: number | null;
  /** ok = can be picked; different = costs something else than the trip's own time; unknown = no price came back */
  state: 'ok' | 'different' | 'unknown';
  /** KTMB has not released this time yet (it is still bookable as a pre-order) */
  awaitingRelease: boolean;
}

const SAME = 0.005;

/**
 * The chips for the sheet: every bookable time on the day and direction except the trip's own. `times` is already the
 * timetable minus exclusions minus the 3h cutoff (schedules policy), so past-cutoff and not-running times never get
 * here. A time that costs differently is kept but disabled (v1 rule: every accepted time costs the same).
 */
export function buildChips(input: {
  ownTime: string;
  times: string[];
  prices: { time?: string | null; final: number }[];
  awaiting?: string[];
  /** the trip's own price when the caller already has it (the checkout does) */
  ownPrice?: number | null;
}): { chips: TimeChip[]; ownPrice: number | null } {
  const priceOf = new Map(input.prices.map(p => [clockKey(p.time ?? ''), p.final]));
  const own = input.ownPrice ?? priceOf.get(clockKey(input.ownTime)) ?? null;
  const chips = input.times
    .filter(t => clockKey(t) !== clockKey(input.ownTime))
    .sort()
    .map((time): TimeChip => {
      const price = priceOf.get(clockKey(time)) ?? null;
      const state = price == null || own == null ? 'unknown' : Math.abs(price - own) < SAME ? 'ok' : 'different';
      return { time, price, state, awaitingRelease: input.awaiting?.includes(time) ?? false };
    });
  return { chips, ownPrice: own };
}
