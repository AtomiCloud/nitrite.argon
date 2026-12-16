/**
 * A purchase attempt that has no known outcome, kept in sessionStorage so a reload or a navigation cannot hand
 * the customer a fresh Book button for a booking that may already exist. zinc's purchase has no idempotency key
 * yet, so until it does the only safe thing is to make the customer look at My bookings first.
 *
 * The stored record is { key, at }: `key` is a fresh random id for the attempt, ready to be sent as the
 * Idempotency-Key once zinc accepts one, and the storage slot is named by a digest of what is being bought, so a
 * DIFFERENT passenger or trip is a different attempt and stays bookable. Nothing personal is stored (the passport
 * only goes into the digest).
 */
export interface PurchaseAttemptBody {
  userId: string;
  date: string;
  time: string;
  direction: string;
  passportNumber: string;
  priority: boolean;
  method: string;
}

export interface PendingAttempt {
  key: string;
  at: number;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'purchase-attempt:';

/** FNV-1a (32 bit, hex) of the canonical body: stable, short, not reversible to the passport number. */
export function attemptHash(b: PurchaseAttemptBody): string {
  const canonical = [b.userId, b.date, b.time, b.direction, b.passportNumber.trim().toUpperCase(), b.priority, b.method]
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
    return typeof v.key === 'string' && typeof v.at === 'number' ? { key: v.key, at: v.at } : null;
  } catch {
    return null;
  }
}

/** Record that an attempt is in flight. Called BEFORE the request goes out, so a reload mid-request is covered. */
export function markPending(hash: string, s: Store | null = store(), now = Date.now()): PendingAttempt {
  const attempt = { key: crypto.randomUUID(), at: now };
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
