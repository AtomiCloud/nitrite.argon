import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('initials', () => {
  it('uses the first and last word of a name', () => {
    // Arrange: inputs are inline
    // Act
    const two = initials('Mock Traveller', 'a@b.co');
    const three = initials('Tan Ah Kow', null);
    // Assert
    expect(two).toBe('MT');
    expect(three).toBe('TK');
  });
  it('uses one letter for a one-word name', () => {
    // Arrange: inputs are inline
    // Act
    const one = initials('traveller', null);
    // Assert
    expect(one).toBe('T');
  });
  it('falls back to the email, then to a question mark', () => {
    // Arrange: inputs are inline
    // Act
    const email = initials(null, 'zed@example.com');
    const none = initials('  ', null);
    // Assert
    expect(email).toBe('Z');
    expect(none).toBe('?');
  });
});
