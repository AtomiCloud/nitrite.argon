/**
 * A purchase attempt that has no known outcome, kept in sessionStorage so a reload or a navigation cannot hand
 * the customer a fresh Book button for a booking that may already exist.
 *
 * The stored record is { key, at, quote }: `key` is a fresh random id for the attempt and is sent as zinc's
 * Idempotency-Key, so re-sending the attempt with the same key (and the same quote) can never book twice: zinc
 * returns the booking the first call made, or makes it once. The storage slot is named by a digest of what is being
 * bought (the boost is a separate call after the purchase and is NOT part of it: toggling it must not mint a new
 * attempt), so a DIFFERENT passenger or trip is a different attempt and stays bookable. Nothing personal is stored (the
 * passport only goes into the digest).
 */
export interface PurchaseAttemptBody {
  userId: string;
  date: string;
  time: string;
  direction: string;
  passportNumber: string;
  method: string;
}

export interface PendingAttempt {
  key: string;
  at: number;
  /** the quote the customer confirmed: a replay must send the same body, or zinc answers 409 */
  quote?: string;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'purchase-attempt:';

/** FNV-1a (32 bit, hex) of the canonical body: stable, short, not reversible to the passport number. */
export function attemptHash(b: PurchaseAttemptBody): string {
  const canonical = [b.userId, b.date, b.time, b.direction, b.passportNumber.trim().toUpperCase(), b.method]
    .map(String)
    .join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function store(): Store | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function readPending(hash: string, s: Store | null = store()): PendingAttempt | null {
  try {
    const raw = s?.getItem(PREFIX + hash);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<PendingAttempt>;
    return typeof v.key === 'string' && typeof v.at === 'number'
      ? { key: v.key, at: v.at, ...(typeof v.quote === 'string' ? { quote: v.quote } : {}) }
      : null;
  } catch {
    return null;
  }
}

/** Record that an attempt is in flight. Called BEFORE the request goes out, so a reload mid-request is covered. */
export function markPending(hash: string, s: Store | null = store(), now = Date.now(), quote?: string): PendingAttempt {
  const attempt: PendingAttempt = { key: crypto.randomUUID(), at: now, ...(quote === undefined ? {} : { quote }) };
  try {
    s?.setItem(PREFIX + hash, JSON.stringify(attempt));
  } catch {
    /* storage blocked: the in-memory guard still holds for this page */
  }
  return attempt;
}

/** The outcome is known (booked, or definitely refused), or the customer has checked My bookings. */
export function clearPending(hash: string, s: Store | null = store()): void {
  try {
    s?.removeItem(PREFIX + hash);
  } catch {
    /* nothing to clear */
  }
}
