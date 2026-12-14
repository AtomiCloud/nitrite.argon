import { describe, expect, it } from 'vitest';
import { isWipedUser, wipeConflictReason, WIPED_USERNAME_PREFIX } from './wipe';
import { parseFailure } from '@/lib/api/problem';

describe('isWipedUser', () => {
  it('is true when the username was rewritten to deleted-xxxxxxxx', () => {
    expect(isWipedUser({ username: 'deleted-a1b2c3d4' })).toBe(true);
    expect(isWipedUser({ username: `${WIPED_USERNAME_PREFIX}ff00ff00` })).toBe(true);
  });

  it('is false for a normal username', () => {
    expect(isWipedUser({ username: 'alice' })).toBe(false);
    expect(isWipedUser({ username: 'user-2024' })).toBe(false);
    expect(isWipedUser({ username: 'bob_smith' })).toBe(false);
  });

  it('treats a null/missing username as not wiped', () => {
    expect(isWipedUser({ username: null })).toBe(false);
    expect(isWipedUser({ username: undefined })).toBe(false);
    expect(isWipedUser({})).toBe(false);
    expect(isWipedUser(null)).toBe(false);
    expect(isWipedUser(undefined)).toBe(false);
  });

  it('is case-sensitive — only lowercase deleted- counts', () => {
    expect(isWipedUser({ username: 'Deleted-a1b2c3d4' })).toBe(false);
  });
});

const wipeType = 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/invalid_user_wipe_operation';
const problem = (data: unknown) => parseFailure({ type: wipeType, title: 'Invalid wipe', status: 409, data });

describe('wipeConflictReason', () => {
  it.each(['wallet_not_empty', 'withdrawal_in_flight', 'already_wiped'])('returns %s from a 409 problem', reason => {
    // Arrange
    const failure = problem({ detail: 'x', userId: 'u-1', reason });
    // Act
    const r = wipeConflictReason(failure);
    // Assert
    expect(r).toBe(reason);
  });

  it('returns null for an unknown reason string', () => {
    // Arrange
    const failure = problem({ reason: 'nope' });
    // Act
    const r = wipeConflictReason(failure);
    // Assert
    expect(r).toBeNull();
  });

  it('returns null when there is no payload, or the problem is another type', () => {
    // Arrange
    const other = parseFailure({
      type: 'https://e.example/docs/l/p/s/m/v1/other',
      title: 't',
      status: 409,
      data: { reason: 'wallet_not_empty' },
    });
    // Act + Assert
    expect(wipeConflictReason(problem(undefined))).toBeNull();
    expect(wipeConflictReason(problem(null))).toBeNull();
    expect(wipeConflictReason(other)).toBeNull();
    expect(wipeConflictReason(null)).toBeNull();
    expect(wipeConflictReason(undefined)).toBeNull();
  });
});
