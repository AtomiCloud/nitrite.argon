import { describe, expect, it } from 'vitest';
import { emailNotificationsOn } from './email-notifications';

describe('emailNotificationsOn', () => {
  it('defaults to on when zinc has no value', () => {
    expect(emailNotificationsOn(undefined)).toBe(true);
    expect(emailNotificationsOn(null)).toBe(true);
  });
  it('is on only unless explicitly false', () => {
    expect(emailNotificationsOn(true)).toBe(true);
    expect(emailNotificationsOn(false)).toBe(false);
  });
});
