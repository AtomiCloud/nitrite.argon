import { describe, expect, it } from 'vitest';
import type { Failure } from '@/lib/api/problem';
import { formatRetryAt, isSetupLimit, setupLimitRetryAt } from './setup-limit';

const refusal = (code: string, retryAt?: string): Pick<Failure, 'payload'> => ({
  payload: { type: 'cardRefusal', refusal: 'TooManyRequests', code, ...(retryAt ? { retryAt } : {}) },
});

describe('setupLimitRetryAt', () => {
  it('reads the time of the setup-limit refusal', () => {
    // Act
    const at = setupLimitRetryAt(refusal('setup_limit', '2026-12-20T06:41:00Z'));
    // Assert
    expect(at?.toISOString()).toBe('2026-12-20T06:41:00.000Z');
  });

  it.each([
    ['another card refusal', refusal('token_used', '2026-12-20T06:41:00Z')],
    ['no time sent', refusal('setup_limit')],
    ['a time that is not a date', refusal('setup_limit', 'tomorrow-ish')],
    ['no card refusal at all', {} as Pick<Failure, 'payload'>],
  ])('is null for %s', (_name, p) => {
    expect(setupLimitRetryAt(p)).toBeNull();
  });
});

describe('isSetupLimit', () => {
  it('is true for the limit with or without a time, false for anything else', () => {
    expect(isSetupLimit(refusal('setup_limit'))).toBe(true);
    expect(isSetupLimit(refusal('setup_limit', '2026-12-20T06:41:00Z'))).toBe(true);
    expect(isSetupLimit(refusal('reactivation_limit'))).toBe(false);
    expect(isSetupLimit({})).toBe(false);
  });
});

describe('formatRetryAt', () => {
  // 14:30 Singapore on 19 Dec 2026
  const now = new Date('2026-12-19T06:30:00Z');

  it('says just the time when it is later today (in the given zone)', () => {
    // Act
    const s = formatRetryAt(new Date('2026-12-19T12:41:00Z'), 'en', now, 'Asia/Singapore');
    // Assert
    expect(s).toMatch(/^8:41\s?pm$/i);
  });

  it('adds the day when it is another day, by the customer’s calendar not UTC', () => {
    // Act: 06:41 UTC on the 20th is 14:41 in Singapore on the 20th
    const tomorrow = formatRetryAt(new Date('2026-12-20T06:41:00Z'), 'en', now, 'Asia/Singapore');
    // 17:00 UTC on the 19th is 01:00 on the 20th in Singapore: past midnight there, still "today" in UTC
    const pastMidnight = formatRetryAt(new Date('2026-12-19T17:00:00Z'), 'en', now, 'Asia/Singapore');
    // Assert
    expect(tomorrow).toMatch(/^Dec 20, 2:41\s?pm$/i);
    expect(pastMidnight).toMatch(/^Dec 20, 1:00\s?am$/i);
  });

  it('rounds UP to the minute so the promised minute is never too early', () => {
    // Act: 12:41:59 UTC is 20:41:59 in Singapore; 12:41:00 exactly stays 20:41
    const late = formatRetryAt(new Date('2026-12-19T12:41:59Z'), 'en', now, 'Asia/Singapore');
    const exact = formatRetryAt(new Date('2026-12-19T12:41:00Z'), 'en', now, 'Asia/Singapore');
    // a second past 23:59 Singapore time is the next calendar day
    const midnight = formatRetryAt(new Date('2026-12-19T15:59:01Z'), 'en', now, 'Asia/Singapore');
    // Assert
    expect(late).toMatch(/^8:42\s?pm$/i);
    expect(exact).toMatch(/^8:41\s?pm$/i);
    expect(midnight).toMatch(/^Dec 20, 12:00\s?am$/i);
  });

  it('uses the language of the page', () => {
    // Act
    const ms = formatRetryAt(new Date('2026-12-20T06:41:00Z'), 'ms', now, 'Asia/Singapore');
    const zh = formatRetryAt(new Date('2026-12-20T06:41:00Z'), 'zh', now, 'Asia/Singapore');
    // Assert
    expect(ms).toContain('20');
    expect(ms.toLowerCase()).toContain('dis');
    expect(zh).toContain('12月');
    expect(zh).toContain('14:41');
  });
});
