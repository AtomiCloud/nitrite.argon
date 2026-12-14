import { describe, expect, it } from 'vitest';
import { emailNotificationsOn } from './email-notifications';

describe('emailNotificationsOn', () => {
  it('defaults to on when zinc has no value', () => {
    // Arrange: inputs are inline
    // Act
    const unset = emailNotificationsOn(undefined);
    const nullValue = emailNotificationsOn(null);
    // Assert
    expect(unset).toBe(true);
    expect(nullValue).toBe(true);
  });
  it('is on only unless explicitly false', () => {
    // Arrange: inputs are inline
    // Act
    const on = emailNotificationsOn(true);
    const off = emailNotificationsOn(false);
    // Assert
    expect(on).toBe(true);
    expect(off).toBe(false);
  });
});
