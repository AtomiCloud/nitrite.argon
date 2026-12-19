import { describe, expect, it } from 'vitest';
import { purposeForStatus } from './booking-purpose';
import { auditHref, dayRange, parseAuditFilters } from './audit-query';
import {
  REASON_CODES,
  clock,
  deadlineFor,
  isMaskedEmail,
  isLive,
  isMaskedFor,
  isMaskedNumber,
  revealFailureKind,
  validateReveal,
} from './logic';
import { MAX_TTL_MS, toAuditPage, toBookingAccess, toPayoutAccess, toRevealBundle } from './model';

describe('isMaskedFor', () => {
  const staff = { isAdmin: true, userId: 'me' };

  it('masks staff looking at another user', () => {
    // Arrange / Act / Assert
    expect(isMaskedFor(staff, 'someone-else')).toBe(true);
  });

  it('never masks the owner of the data', () => {
    expect(isMaskedFor(staff, 'me')).toBe(false);
    expect(isMaskedFor({ isAdmin: false, userId: 'me' }, 'someone-else')).toBe(false);
  });

  it('does not mask when the subject is unknown', () => {
    // an owner zinc did not name is masked too (fail closed)
    expect(isMaskedFor(staff, null)).toBe(true);
    expect(isMaskedFor(staff, undefined)).toBe(true);
  });
});

describe('validateReveal', () => {
  it('accepts a username and one of the fixed reason codes', () => {
    // Arrange
    const input = { username: 'wong-kx', reason: 'support_request' };
    // Act
    const errors = validateReveal(input);
    // Assert
    expect(errors).toEqual({});
  });

  it.each([
    [{ username: '', reason: 'support_request' }, { username: 'usernameRequired' }],
    [{ username: 'a', reason: '' }, { reason: 'reasonRequired' }],
    [{ username: 'a', reason: 'because I said so' }, { reason: 'reasonRequired' }],
  ])('reports %j', (input, expected) => {
    expect(validateReveal(input)).toEqual(expected);
  });

  it('never trims or folds the typed username: zinc compares it exactly as typed', () => {
    expect(validateReveal({ username: ' Wong-KX ', reason: 'ticket_issue' })).toEqual({});
  });

  it('offers exactly the five reason codes zinc accepts', () => {
    expect([...REASON_CODES]).toEqual([
      'support_request',
      'refund_or_payout',
      'ticket_issue',
      'fraud_review',
      'legal_request',
    ]);
  });
});

describe('revealFailureKind', () => {
  it.each([
    [{ code: 'reveal_username_mismatch', status: 403 }, 'mismatch'],
    [{ code: 'reveal_rate_limited', status: 429 }, 'rateLimited'],
    [{ code: 'unknown', status: 429 }, 'rateLimited'],
    [{ code: 'unknown', status: 403, reason: 'reveal_username_mismatch' }, 'mismatch'],
    [{ code: 'validation_error', status: 400 }, 'other'],
    [{ code: 'local', status: 0 }, 'other'],
  ])('reads %j as %s', (failure, kind) => {
    expect(revealFailureKind(failure)).toBe(kind);
  });
});

describe('clock', () => {
  it('shows minutes and padded seconds, never negative', () => {
    expect(clock(4 * 60_000 + 7_000)).toBe('4:07');
    expect(clock(1)).toBe('0:01');
    expect(clock(-5000)).toBe('0:00');
  });
});

describe('toRevealBundle', () => {
  const base = {
    subjectUserId: 'u1',
    revealedAt: '2026-12-17T10:00:00Z',
    expiresAt: '2026-12-17T10:05:00Z',
  };

  it('maps one reveal into lookups by booking and passenger id, with the server lifetime', () => {
    // Arrange
    const res = {
      ...base,
      email: 'wong@example.com',
      bookings: [
        {
          bookingId: 'b1',
          passengers: [{ fullName: 'WONG KAI XIN', passportNumber: 'G5550123C', passportExpiry: '30-11-2032' }],
          ticketLink: 'https://t/1.pdf',
        },
      ],
      passengers: [{ id: 'p1', fullName: 'WONG KAI XIN', passportNumber: 'G5550123C', passportExpiry: '30-11-2032' }],
      bookingsTruncated: true,
    };
    // Act
    const bundle = toRevealBundle(res);
    // Assert
    expect(bundle).toMatchObject({
      subjectUserId: 'u1',
      ttlMs: 300_000,
      email: 'wong@example.com',
      truncated: true,
      ticketLinks: { b1: 'https://t/1.pdf' },
    });
    expect(bundle?.bookingPassengers.b1.fullName).toBe('WONG KAI XIN');
    expect(bundle?.passengers.p1.passportNumber).toBe('G5550123C');
  });

  it('never lives longer than five minutes, whatever the server says', () => {
    expect(MAX_TTL_MS).toBe(300_000);
    expect(toRevealBundle({ ...base, expiresAt: '2027-12-17T10:00:00Z' })?.ttlMs).toBe(MAX_TTL_MS);
  });

  it('refuses a grant with no time left instead of stretching it', () => {
    // Arrange: expiresAt not after revealedAt (zero and negative lifetimes)
    const zero = { ...base, expiresAt: base.revealedAt };
    const negative = { ...base, expiresAt: '2026-12-17T09:00:00Z' };
    // Act / Assert
    expect(toRevealBundle(zero)).toBeNull();
    expect(toRevealBundle(negative)).toBeNull();
  });

  it.each([null, undefined, { ...base, subjectUserId: '' }, { ...base, expiresAt: 'soon' }])(
    'rejects an unusable reveal %j',
    res => {
      expect(toRevealBundle(res as never)).toBeNull();
    },
  );
});

describe('toAuditPage', () => {
  it('reads the page body and ignores rows without an id', () => {
    // Arrange
    const body = {
      items: [{ id: 'a1', outcome: 'Mismatch', createdAt: '2026-12-17T10:00:00Z' }, { nope: true }],
      pageSize: 50,
      total: 61,
    };
    // Act
    const page = toAuditPage(body);
    // Assert
    expect(page.total).toBe(61);
    expect(page.rows).toHaveLength(1);
    expect(page.rows[0]).toMatchObject({ id: 'a1', outcome: 'Mismatch', actorUsername: '' });
  });

  it('treats anything unreadable as an empty page', () => {
    expect(toAuditPage('boom')).toEqual({ rows: [], pageSize: 50, total: 0 });
  });
});

describe('audit query', () => {
  it('round-trips the filters through the URL and drops empty values and page 1', () => {
    // Arrange
    const filters = parseAuditFilters({ subjectUserId: ' u1 ', from: '2026-12-01', to: 'nope', page: '3' });
    // Act
    const href = auditHref(filters);
    // Assert
    expect(filters).toEqual({
      subjectUserId: 'u1',
      actorUserId: '',
      kind: '',
      from: '2026-12-01',
      to: '',
      page: 3,
    });
    expect(href).toBe('/pii-access-log?subjectUserId=u1&from=2026-12-01&page=3');
    expect(auditHref(parseAuditFilters({}))).toBe('/pii-access-log');
  });

  it('turns SGT days into zinc UTC bounds: from inclusive, to exclusive (the next day)', () => {
    // Arrange / Act
    const r = dayRange('2026-12-17', '2026-12-17');
    // Assert
    expect(r).toEqual({ from: '2026-12-16T16:00:00.000Z', to: '2026-12-17T16:00:00.000Z' });
  });
});

describe('purposeForStatus', () => {
  it.each([
    ['RequireManualIntervention', 'manual_intervention'],
    ['Completed', 'ticket_repair'],
    ['Terminated', 'terminate_refund'],
    ['Refunded', 'terminate_refund'],
    ['Pending', null],
    ['Cancelled', null],
    [null, null],
  ])('maps %s to %s', (status, purpose) => {
    expect(purposeForStatus(status)).toBe(purpose);
  });

  it('parses a kind and the ids on audit rows, and filters by kind in the URL', () => {
    // Arrange
    const page = toAuditPage({
      items: [
        {
          id: 'a',
          kind: 'ManualPayout',
          withdrawalId: 'w1',
          outcome: 'NotApplicable',
          createdAt: '2026-12-17T10:00:00Z',
        },
      ],
    });
    // Act
    const href = auditHref(parseAuditFilters({ kind: 'BookingAccess', page: '2' }));
    // Assert
    expect(page.rows[0]).toMatchObject({ kind: 'ManualPayout', withdrawalId: 'w1', outcome: 'NotApplicable' });
    expect(href).toBe('/pii-access-log?kind=BookingAccess&page=2');
    expect(parseAuditFilters({ kind: 'bogus' }).kind).toBe('');
  });
});

describe('scoped access mappers', () => {
  const times = { revealedAt: '2026-12-17T10:00:00Z', expiresAt: '2026-12-17T10:05:00Z' };

  it('reads a booking access with its ticket link and lifetime', () => {
    // Arrange
    const res = {
      bookingId: 'b1',
      userId: 'u1',
      status: 'Completed',
      purpose: 'ticket_repair',
      passenger: { fullName: 'WONG KAI XIN', passportNumber: 'G5550123C', passportExpiry: '30-11-2032' },
      ticketLink: 'https://t/1.pdf',
      ...times,
    };
    // Act
    const access = toBookingAccess(res);
    // Assert
    expect(access).toMatchObject({ bookingId: 'b1', ticketLink: 'https://t/1.pdf', ttlMs: 300_000 });
    expect(toBookingAccess({ ...res, ticketLink: null })?.ticketLink).toBeNull();
    expect(toBookingAccess({ ...res, expiresAt: 'x' })).toBeNull();
  });

  it('reads a payout number and rejects an unusable one', () => {
    // Arrange / Act / Assert
    expect(
      toPayoutAccess({ withdrawalId: 'w1', userId: 'u1', payNowNumber: '91234567', status: 'Pending', ...times }),
    ).toMatchObject({ payNowNumber: '91234567', ttlMs: 300_000 });
    expect(
      toPayoutAccess({ withdrawalId: 'w1', userId: 'u1', payNowNumber: '', status: 'Pending', ...times }),
    ).toBeNull();
  });

  it('tells a masked PayNow number from a real one', () => {
    expect(isMaskedNumber('******67')).toBe(true);
    expect(isMaskedNumber('91234567')).toBe(false);
    expect(isMaskedNumber(null)).toBe(false);
  });
});

describe('audit URL hardening', () => {
  it('drops dates that are not real days and bounds the page to 1..10000', () => {
    // Arrange / Act
    const bad = parseAuditFilters({ from: '2026-02-31', to: '2026-13-01', page: '999999' });
    const low = parseAuditFilters({ page: '-4' });
    // Assert
    expect(bad).toMatchObject({ from: '', to: '', page: 10000 });
    expect(low.page).toBe(1);
  });

  it('puts a reversed range the right way round', () => {
    expect(parseAuditFilters({ from: '2026-12-20', to: '2026-12-01' })).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-20',
    });
  });

  it('never mislabels an unknown kind as a username reveal', () => {
    // Arrange
    const row = { id: 'a1', createdAt: '2026-12-17T10:00:00Z', kind: 'Brand new', outcome: 'Success' };
    // Act / Assert
    expect(toAuditPage({ items: [row], page: 1, pageSize: 50, total: 1 }).rows[0].kind).toBe('Unknown');
  });
});

describe('monotonic deadlines', () => {
  it('counts a grant from when the request left, capped at five minutes', () => {
    // Arrange / Act / Assert
    expect(deadlineFor(1000, 3000)).toBe(4000);
    expect(deadlineFor(1000, 10 * 60_000)).toBe(1000 + 5 * 60_000);
  });

  it('is over exactly at the deadline, never one tick later', () => {
    expect(isLive(4000, 3999)).toBe(true);
    expect(isLive(4000, 4000)).toBe(false);
    expect(isLive(4000, 9_999_999)).toBe(false);
  });

  it('an answer that took longer than its lifetime is dead on arrival', () => {
    // Arrange: a 1s grant requested at t=100ms, answered at t=1900ms (1.8s of transport)
    const until = deadlineFor(100, 1000);
    // Act / Assert
    expect(isLive(until, 1900)).toBe(false);
  });
});

describe('countdown rounding and masked labels', () => {
  it('a wait never shows more time than is left (floor); a lifetime never less (ceil)', () => {
    // Arrange / Act / Assert
    expect(clock(299_400, 'floor')).toBe('4:59');
    expect(clock(299_400)).toBe('5:00');
    expect(clock(-5, 'floor')).toBe('0:00');
  });

  it('knows an email in the masked shape', () => {
    expect(isMaskedEmail('j***@e***.com')).toBe(true);
    expect(isMaskedEmail('john@example.com')).toBe(false);
    expect(isMaskedEmail(null)).toBe(false);
  });
});
