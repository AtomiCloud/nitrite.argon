import { describe, expect, it } from 'vitest';
import { canAcceptTerms, createUserBody, marketingConsentDate, marketingConsentOn } from './marketing-consent';

describe('marketingConsentOn', () => {
  it.each([
    [undefined, false],
    [null, false],
    [false, false],
    [true, true],
  ])('reads %s as %s (opt-in: only an explicit true is on)', (value, expected) => {
    // act + assert
    expect(marketingConsentOn(value)).toBe(expected);
  });
});

describe('canAcceptTerms', () => {
  it('needs Terms and Privacy and never looks at marketing', () => {
    // arrange / act / assert
    expect(canAcceptTerms(true, true)).toBe(true);
    expect(canAcceptTerms(true, false)).toBe(false);
    expect(canAcceptTerms(false, true)).toBe(false);
  });
});

describe('createUserBody', () => {
  it('sends false when the box is unticked and keeps the sync fields', () => {
    // arrange
    const sync = { username: 'seal', idToken: 'i', accessToken: 'a' };
    // act
    const body = createUserBody(sync, false);
    // assert
    expect(body).toEqual({ ...sync, marketingConsent: false });
  });

  it('sends true only when the box was ticked', () => {
    expect(createUserBody({ username: 'seal' }, true)).toEqual({ username: 'seal', marketingConsent: true });
  });
});

describe('marketingConsentDate', () => {
  it('is null for never-decided or unreadable values and a Date otherwise', () => {
    expect(marketingConsentDate(null)).toBeNull();
    expect(marketingConsentDate(undefined)).toBeNull();
    expect(marketingConsentDate('not a date')).toBeNull();
    expect(marketingConsentDate('2026-12-01T10:00:00Z')?.toISOString()).toBe('2026-12-01T10:00:00.000Z');
  });
});
