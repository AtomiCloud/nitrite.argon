import { describe, expect, it } from 'vitest';
import type { BookingKtmbCheckRes } from '@/lib/api/core/data-contracts';
import {
  KTMB_CHECK_POLL_TIMEOUT_MS,
  deriveKtmbCheckView,
  isKtmbCheckProminent,
  relativeAge,
  shouldPoll,
} from './ktmb_check';

const NOW = Date.parse('2026-10-31T10:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();

function check(over: Partial<BookingKtmbCheckRes> = {}): BookingKtmbCheckRes {
  return {
    id: 'c1',
    bookingId: 'b1',
    status: 'Pending',
    requestedAt: ago(5_000),
    requestedBy: 'admin',
    checkedAt: null,
    ktmbBookingNo: null,
    ktmbTicketNo: null,
    claimedByBookingId: null,
    claimedBySelf: false,
    error: null,
    ...over,
  };
}

describe('deriveKtmbCheckView', () => {
  it('null check means never checked', () => {
    // Arrange: inputs are inline
    // Act
    const v = deriveKtmbCheckView(null, NOW);
    // Assert
    expect(v).toEqual({ kind: 'none' });
  });

  it('Found + no claimant is an unclaimed ticket', () => {
    // Arrange
    const found = check({ status: 'Found', ktmbBookingNo: 'KB1', ktmbTicketNo: 'T1', checkedAt: ago(1000) });
    // Act
    const v = deriveKtmbCheckView(found, NOW);
    // Assert
    expect(v).toEqual({ kind: 'found', ktmbBookingNo: 'KB1', ktmbTicketNo: 'T1', claim: { kind: 'unclaimed' } });
  });

  it('Found with a failed claim lookup is unknown, never unclaimed', () => {
    // Arrange
    const failedLookup = check({ status: 'Found', ktmbBookingNo: 'KB1', error: 'search 502' });
    // Act
    const v = deriveKtmbCheckView(failedLookup, NOW);
    // Assert
    expect(v).toMatchObject({ kind: 'found', claim: { kind: 'unknown', error: 'search 502' } });
  });

  it('Found claimed by this booking', () => {
    // Arrange
    const claimedBySelf = check({ status: 'Found', claimedByBookingId: 'b1', claimedBySelf: true });
    // Act
    const v = deriveKtmbCheckView(claimedBySelf, NOW);
    // Assert
    expect(v).toMatchObject({ kind: 'found', claim: { kind: 'self' } });
  });

  it('Found claimed by another booking carries its id', () => {
    // Arrange
    const claimedByOther = check({ status: 'Found', claimedByBookingId: 'b2', claimedBySelf: false });
    // Act
    const v = deriveKtmbCheckView(claimedByOther, NOW);
    // Assert
    expect(v).toMatchObject({ kind: 'found', claim: { kind: 'other', bookingId: 'b2' } });
  });

  it('NotFound', () => {
    // Arrange
    const notFound = check({ status: 'NotFound' });
    // Act
    const v = deriveKtmbCheckView(notFound, NOW);
    // Assert
    expect(v).toEqual({ kind: 'notFound' });
  });

  it('Departed', () => {
    // Arrange
    const departed = check({ status: 'Departed' });
    // Act
    const v = deriveKtmbCheckView(departed, NOW);
    // Assert
    expect(v).toEqual({ kind: 'departed' });
  });

  it('Error carries the error text', () => {
    // Arrange
    const withText = check({ status: 'Error', error: 'boom' });
    const withoutText = check({ status: 'Error', error: null });
    // Act
    const v = deriveKtmbCheckView(withText, NOW);
    const nullError = deriveKtmbCheckView(withoutText, NOW);
    // Assert
    expect(v).toEqual({
      kind: 'error',
      error: 'boom',
    });
    expect(nullError).toEqual({
      kind: 'error',
      error: null,
    });
  });

  it('Pending inside the window is not timed out', () => {
    // Arrange
    const pending = check({ requestedAt: ago(10_000) });
    // Act
    const v = deriveKtmbCheckView(pending, NOW);
    // Assert
    expect(v).toMatchObject({
      kind: 'pending',
      timedOut: false,
    });
  });

  it('Pending past the timeout is timed out', () => {
    // Arrange
    const requestedAt = ago(KTMB_CHECK_POLL_TIMEOUT_MS);
    // Act
    const v = deriveKtmbCheckView(check({ requestedAt }), NOW);
    // Assert
    expect(v).toEqual({
      kind: 'pending',
      requestedAt,
      timedOut: true,
    });
  });
});

describe('shouldPoll', () => {
  it('polls a fresh Pending check', () => {
    // Arrange
    const pending = check();
    // Act
    const polls = shouldPoll(pending, NOW);
    // Assert
    expect(polls).toBe(true);
  });

  it('stops once Pending is older than the timeout', () => {
    // Arrange
    const justInside = check({ requestedAt: ago(KTMB_CHECK_POLL_TIMEOUT_MS - 1) });
    const atTimeout = check({ requestedAt: ago(KTMB_CHECK_POLL_TIMEOUT_MS) });
    // Act
    const pollsJustInside = shouldPoll(justInside, NOW);
    const pollsAtTimeout = shouldPoll(atTimeout, NOW);
    // Assert
    expect(pollsJustInside).toBe(true);
    expect(pollsAtTimeout).toBe(false);
  });

  it('never polls a settled or missing check', () => {
    // Arrange
    const settled = ['Found', 'NotFound', 'Departed', 'Error'];
    // Act
    const pollsMissing = shouldPoll(null, NOW);
    const pollsSettled = settled.map(status => shouldPoll(check({ status }), NOW));
    // Assert
    expect(pollsMissing).toBe(false);
    for (const polls of pollsSettled) expect(polls).toBe(false);
  });
});

describe('relativeAge', () => {
  it('buckets by unit', () => {
    // Arrange
    const thirtySecondsAgo = ago(30_000);
    const fiveMinutesAgo = ago(5 * 60_000);
    const threeHoursAgo = ago(3 * 3_600_000);
    const fiftyHoursAgo = ago(50 * 3_600_000);
    // Act
    const justNow = relativeAge(thirtySecondsAgo, NOW);
    const minutes = relativeAge(fiveMinutesAgo, NOW);
    const hours = relativeAge(threeHoursAgo, NOW);
    const days = relativeAge(fiftyHoursAgo, NOW);
    // Assert
    expect(justNow).toEqual({ unit: 'justNow', value: 0 });
    expect(minutes).toEqual({ unit: 'minutes', value: 5 });
    expect(hours).toEqual({ unit: 'hours', value: 3 });
    expect(days).toEqual({ unit: 'days', value: 2 });
  });

  it('clamps future timestamps (clock skew) to just now', () => {
    // Arrange
    const aMinuteAhead = new Date(NOW + 60_000).toISOString();
    // Act
    const age = relativeAge(aMinuteAhead, NOW);
    // Assert
    expect(age).toEqual({ unit: 'justNow', value: 0 });
  });
});

describe('isKtmbCheckProminent', () => {
  it('is prominent only for Recovering and Duplicate', () => {
    // Arrange: inputs are inline
    // Act
    const recovering = isKtmbCheckProminent('Recovering');
    const duplicate = isKtmbCheckProminent('Duplicate');
    const completed = isKtmbCheckProminent('Completed');
    const missing = isKtmbCheckProminent(null);
    // Assert
    expect(recovering).toBe(true);
    expect(duplicate).toBe(true);
    expect(completed).toBe(false);
    expect(missing).toBe(false);
  });
});
