import type { CartLine } from './model';
import type { PassengerDetails } from '@/features/purchase/model';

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

function isPassenger(v: unknown): v is PassengerDetails {
  const p = v as Partial<PassengerDetails> | null;
  return p != null && isStr(p.fullName) && isStr(p.gender) && isStr(p.passportNumber) && isStr(p.passportExpiry);
}

function isLine(v: unknown): v is CartLine {
  const l = v as Partial<CartLine> | null;
  return (
    l != null &&
    isStr(l.id) &&
    isStr(l.date) &&
    isStr(l.time) &&
    isStr(l.direction) &&
    isPassenger(l.passenger) &&
    typeof l.priority === 'boolean' &&
    typeof l.canBoost === 'boolean'
  );
}

/** What is stored, as lines. A damaged or foreign value is an empty cart, never a crash. */
export function parseCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter(isLine) : [];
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

export function writeCart(userId: string, lines: CartLine[], s: Store | null = browserStore()): void {
  try {
    if (lines.length === 0) s?.removeItem(cartKey(userId));
    else s?.setItem(cartKey(userId), JSON.stringify(lines));
  } catch {
    /* storage blocked or full: the cart then lives only until the page closes */
  }
  try {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(CART_EVENT));
  } catch {
    /* no window */
  }
}

export const clearCart = (userId: string, s?: Store | null): void => writeCart(userId, [], s);

/** One passenger on one train: the same key zinc's duplicate_line / already_booked rules use. */
export function sameBooking(a: Pick<CartLine, 'date' | 'time' | 'direction' | 'passenger'>, b: typeof a): boolean {
  return (
    a.date === b.date &&
    a.time === b.time &&
    a.direction === b.direction &&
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

export function updateLine(lines: CartLine[], id: string, patch: Partial<Pick<CartLine, 'passenger' | 'priority'>>) {
  return lines.map(l => (l.id === id ? { ...l, ...patch } : l));
}

/** A new random line id. */
export const newLineId = (): string => crypto.randomUUID();
