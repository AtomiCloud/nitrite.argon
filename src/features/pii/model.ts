import type {
  BookingPiiAccessRes,
  PayoutDetailsRes,
  PiiAuditRowRes,
  PiiRevealPassengerRes,
  PiiRevealRes,
} from '@/lib/api/core/data-contracts';

/**
 * Feature-owned PII models: plain TypeScript, no generated transport types. `api.ts` is the only file that
 * reads the wire shape; everything else speaks these.
 */

/** One passenger's unmasked details. */
export interface RevealedPassenger {
  fullName: string;
  passportNumber: string;
  /** dd-MM-yyyy */
  passportExpiry: string | null;
}

/**
 * The unmasked data of ONE user, as one reveal returned it. It lives in React state only (never storage, URL
 * or any cache) and is dropped at `expiresAt`, on navigation, or by "Hide details".
 */
export interface RevealBundle {
  subjectUserId: string;
  /** how long this reveal stays valid, from the server's own clock (revealedAt -> expiresAt) */
  ttlMs: number;
  email: string | null;
  /** by booking id */
  bookingPassengers: Record<string, RevealedPassenger>;
  /** by saved-passenger id */
  passengers: Record<string, RevealedPassenger>;
  /** by booking id: the ticket link staff only get from a reveal */
  ticketLinks: Record<string, string>;
  /** zinc returns the newest 200 bookings; true when there were more */
  truncated: boolean;
}

/** Longest a reveal may stay on screen: zinc grants five minutes; a clock or server mistake must not unmask for longer. */
export const MAX_TTL_MS = 5 * 60_000;

function passenger(p: PiiRevealPassengerRes | null | undefined): RevealedPassenger | null {
  if (!p || typeof p.fullName !== 'string' || typeof p.passportNumber !== 'string') return null;
  return { fullName: p.fullName, passportNumber: p.passportNumber, passportExpiry: p.passportExpiry ?? null };
}

/** The wire reveal -> a bundle; null when it is not a usable reveal (the screen then reports a failure). */
export function toRevealBundle(res: PiiRevealRes | null | undefined): RevealBundle | null {
  if (!res || typeof res.subjectUserId !== 'string' || res.subjectUserId === '') return null;
  const revealedAt = Date.parse(res.revealedAt);
  const expiresAt = Date.parse(res.expiresAt);
  // a grant with no time left is not a grant: refuse it rather than stretching it
  if (!Number.isFinite(revealedAt) || !Number.isFinite(expiresAt) || expiresAt <= revealedAt) return null;
  const bookingPassengers: Record<string, RevealedPassenger> = {};
  const ticketLinks: Record<string, string> = {};
  for (const b of res.bookings ?? []) {
    const p = passenger(b.passengers?.[0]);
    if (b.bookingId && p) bookingPassengers[b.bookingId] = p;
    if (b.bookingId && typeof b.ticketLink === 'string' && b.ticketLink !== '') ticketLinks[b.bookingId] = b.ticketLink;
  }
  const passengers: Record<string, RevealedPassenger> = {};
  for (const raw of res.passengers ?? []) {
    const p = passenger(raw);
    if (raw.id && p) passengers[raw.id] = p;
  }
  return {
    subjectUserId: res.subjectUserId,
    ttlMs: Math.min(MAX_TTL_MS, expiresAt - revealedAt),
    email: typeof res.email === 'string' && res.email !== '' ? res.email : null,
    bookingPassengers,
    passengers,
    ticketLinks,
    truncated: res.bookingsTruncated === true,
  };
}

export type RevealOutcome = 'Success' | 'Mismatch' | 'RateLimited' | 'NotApplicable' | 'Failed';
export type AuditKind = 'UsernameReveal' | 'ManualPayout' | 'BookingAccess' | 'TicketRepair';

/** One booking's real values for one staff task (scoped access, no username). In memory only. */
export interface BookingAccess {
  bookingId: string;
  userId: string;
  purpose: string;
  passenger: RevealedPassenger;
  ticketLink: string | null;
  ttlMs: number;
}

/** A withdrawal's real PayNow number while a manual payout is due. In memory only. */
export interface PayoutAccess {
  withdrawalId: string;
  userId: string;
  payNowNumber: string;
  ttlMs: number;
}

function ttl(revealedAt: string, expiresAt: string): number | null {
  const from = Date.parse(revealedAt);
  const to = Date.parse(expiresAt);
  return Number.isFinite(from) && Number.isFinite(to) && to > from ? Math.min(MAX_TTL_MS, to - from) : null;
}

export function toBookingAccess(res: BookingPiiAccessRes | null | undefined): BookingAccess | null {
  const p = passenger(res?.passenger);
  const ttlMs = res ? ttl(res.revealedAt, res.expiresAt) : null;
  if (!res || !p || ttlMs === null || !res.bookingId) return null;
  return {
    bookingId: res.bookingId,
    userId: res.userId,
    purpose: res.purpose,
    passenger: p,
    ticketLink: typeof res.ticketLink === 'string' && res.ticketLink !== '' ? res.ticketLink : null,
    ttlMs,
  };
}

export function toPayoutAccess(res: PayoutDetailsRes | null | undefined): PayoutAccess | null {
  const ttlMs = res ? ttl(res.revealedAt, res.expiresAt) : null;
  if (!res || ttlMs === null || !res.withdrawalId || !res.payNowNumber) return null;
  return { withdrawalId: res.withdrawalId, userId: res.userId, payNowNumber: res.payNowNumber, ttlMs };
}

/** One line of the PII access log. Ids and usernames only. */
export interface AuditRow {
  id: string;
  /** ISO date-time */
  createdAt: string;
  actorUserId: string;
  actorUsername: string;
  subjectUserId: string;
  reason: string;
  outcome: RevealOutcome | 'Unknown';
  /** 'Unknown' for a kind this build does not know: never mislabelled as another door */
  kind: AuditKind | 'Unknown';
  /** the withdrawal / booking a scoped access was for */
  withdrawalId: string | null;
  bookingId: string | null;
}

const OUTCOMES: readonly string[] = ['Success', 'Mismatch', 'RateLimited', 'NotApplicable', 'Failed'];
const KINDS: readonly string[] = ['UsernameReveal', 'ManualPayout', 'BookingAccess', 'TicketRepair'];

export function toAuditRow(r: PiiAuditRowRes): AuditRow {
  return {
    id: r.id,
    createdAt: r.createdAt,
    actorUserId: r.actorUserId ?? '',
    actorUsername: r.actorUsername ?? '',
    subjectUserId: r.subjectUserId ?? '',
    reason: r.reason ?? '',
    outcome: OUTCOMES.includes(r.outcome ?? '') ? (r.outcome as RevealOutcome) : 'Unknown',
    kind: KINDS.includes(r.kind ?? '') ? (r.kind as AuditKind) : 'Unknown',
    withdrawalId: r.withdrawalId ?? null,
    bookingId: r.bookingId ?? null,
  };
}

/** One page of the log: the rows (newest first), the page size zinc used and the total across pages. */
export interface AuditPage {
  rows: AuditRow[];
  pageSize: number;
  total: number;
}

/** zinc's page body ({items, page, pageSize, total}); anything unreadable is an empty page. */
export function toAuditPage(body: unknown): AuditPage {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const items = Array.isArray(b.items) ? b.items : [];
  const rows = items
    .filter((r): r is PiiAuditRowRes => !!r && typeof r === 'object' && typeof (r as { id?: unknown }).id === 'string')
    .map(toAuditRow);
  return {
    rows,
    pageSize: typeof b.pageSize === 'number' && b.pageSize > 0 ? b.pageSize : 50,
    total: typeof b.total === 'number' && b.total >= 0 ? b.total : rows.length,
  };
}
