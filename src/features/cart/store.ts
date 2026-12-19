import type { CartLine } from './model';
import type { PassengerDetails } from '@/features/purchase/model';
import { cartSignature } from './line-view';
import { timesOverlap } from '@/features/multislot/times';

/**
 * The cart lives in the browser (localStorage), one per signed-in user, and is cleared when the payment succeeds.
 * Everything here is pure over a Storage-like object (or null when storage is blocked) and never throws.
 */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'cart:v1:';
/** Same-tab change signal (the `storage` event only reaches other tabs). */
export const CART_EVENT = 'cart:changed';

export const cartKey = (userId: string): string => PREFIX + userId;

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v !== '';

const ZINC_DATE = /^\d{2}-\d{2}-\d{4}$/;
const CLOCK = /^\d{2}:\d{2}(:\d{2})?$/;

function isPassenger(v: unknown): v is PassengerDetails {
  const p = v as Partial<PassengerDetails> | null;
  return (
    p != null &&
    isStr(p.fullName) &&
    (p.gender === 'M' || p.gender === 'F') &&
    isStr(p.passportNumber) &&
    isStr(p.passportExpiry) &&
    ZINC_DATE.test(p.passportExpiry)
  );
}

/** A strict clock time: HH:mm or HH:mm:ss, hours 00-23, minutes and seconds 00-59. */
const STRICT_CLOCK = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;
const normalClock = (t: string): string => (t.length === 5 ? `${t}:00` : t);
/** At most this many extra times on one trip (zinc: 3 times in all, the trip's own included). */
export const MAX_EXTRA_TIMES = 2;

/** Valid other times: real clock times, normalised, no repeats, never the trip's own time, at most 2. */
function validExtras(l: { time: string; alternativeTimes?: unknown }): boolean {
  if (l.alternativeTimes === undefined) return true;
  const a = l.alternativeTimes;
  if (!Array.isArray(a) || a.length > MAX_EXTRA_TIMES) return false;
  if (!a.every(x => typeof x === 'string' && STRICT_CLOCK.test(x))) return false;
  const all = [l.time, ...a].map(x => normalClock(x as string));
  return new Set(all).size === all.length;
}

function isLine(v: unknown): v is CartLine {
  const l = v as Partial<CartLine> | null;
  return (
    l != null &&
    isStr(l.id) &&
    isStr(l.date) &&
    ZINC_DATE.test(l.date) &&
    isStr(l.time) &&
    CLOCK.test(l.time) &&
    (l.direction === 'WToJ' || l.direction === 'JToW') &&
    isPassenger(l.passenger) &&
    typeof l.priority === 'boolean' &&
    typeof l.canBoost === 'boolean' &&
    validExtras(l as { time: string; alternativeTimes?: unknown }) &&
    (l.together === undefined || typeof l.together === 'boolean')
  );
}

/** What is stored, as lines. A damaged or foreign value is an empty cart, never a crash. */
export function parseCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v)
      ? v
          .filter(isLine)
          .map(l =>
            l.alternativeTimes === undefined ? l : { ...l, alternativeTimes: l.alternativeTimes.map(normalClock) },
          )
      : [];
  } catch {
    return [];
  }
}

export function readCart(userId: string, s: Store | null = browserStore()): CartLine[] {
  try {
    return parseCart(s?.getItem(cartKey(userId)) ?? null);
  } catch {
    return [];
  }
}

/** The raw text, for useSyncExternalStore (a stable string compares by value). */
export function readCartRaw(userId: string, s: Store | null = browserStore()): string {
  try {
    return s?.getItem(cartKey(userId)) ?? '';
  } catch {
    return '';
  }
}

/**
 * Save the cart. Returns false when the browser would not keep it (storage blocked or full): the caller must say so
 * rather than show a trip as added. Verified by reading it back.
 */
export function writeCart(userId: string, lines: CartLine[], s: Store | null = browserStore()): boolean {
  let saved = false;
  try {
    if (s == null) throw new Error('no storage');
    if (lines.length === 0) {
      s.removeItem(cartKey(userId));
      saved = true;
    } else {
      const text = JSON.stringify(lines);
      s.setItem(cartKey(userId), text);
      saved = s.getItem(cartKey(userId)) === text;
    }
  } catch {
    saved = false;
  }
  try {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(CART_EVENT));
  } catch {
    /* no window */
  }
  return saved;
}

/**
 * Remove the trips that were paid for. A trip is the paid one only when its id AND its content are what was sent: a
 * trip added meanwhile (another tab), or the same trip edited since, stays. Returns false when the cart could not be saved.
 */
export function removePaid(userId: string, paid: CartLine[], s?: Store | null): boolean {
  // the group switch is not part of what a trip IS: a default-on party line is stored without `together` but was sent
  // with `together: true`, and it was still paid for
  const same = (l: CartLine) => cartSignature([{ ...l, together: undefined }]);
  const sent = new Map(paid.map(l => [l.id, same(l)]));
  return writeCart(
    userId,
    readCart(userId, s).filter(l => sent.get(l.id) !== same(l)),
    s,
  );
}

/**
 * One passenger on one train: the same key zinc's duplicate_line / already_booked rules use. With several times it is
 * any shared time (zinc compares the REQUESTED time sets: a passenger gets one ticket for one date and direction).
 */
export function sameBooking(
  a: Pick<CartLine, 'date' | 'time' | 'direction' | 'passenger' | 'alternativeTimes'>,
  b: typeof a,
): boolean {
  return (
    timesOverlap(a, b) &&
    a.passenger.passportNumber.trim().toUpperCase() === b.passenger.passportNumber.trim().toUpperCase()
  );
}

export type AddResult = { ok: true; lines: CartLine[] } | { ok: false; reason: 'duplicate' | 'full' };

/** Add a trip. The same passenger on the same train is refused (zinc would), and so is a cart over `max` trips. */
export function addLine(lines: CartLine[], line: Omit<CartLine, 'id'>, max: number, id: string): AddResult {
  if (lines.some(l => sameBooking(l, line))) return { ok: false, reason: 'duplicate' };
  if (lines.length >= max) return { ok: false, reason: 'full' };
  return { ok: true, lines: [...lines, { ...line, id }] };
}

export const removeLine = (lines: CartLine[], id: string): CartLine[] => lines.filter(l => l.id !== id);

export function updateLine(
  lines: CartLine[],
  id: string,
  patch: Partial<Pick<CartLine, 'passenger' | 'priority' | 'alternativeTimes' | 'together'>>,
): CartLine[] {
  return lines.map(l => {
    if (l.id !== id) return l;
    const next: CartLine = { ...l, ...patch };
    // no extra times = an ordinary trip: the fields are left out, never stored as empty
    if ((next.alternativeTimes?.length ?? 0) === 0) {
      delete next.alternativeTimes;
      delete next.together;
    }
    return next;
  });
}

/** A new random line id. */
export const newLineId = (): string => crypto.randomUUID();
