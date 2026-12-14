import { describe, expect, it } from 'vitest';
import { shortenId } from './ids';

describe('shortenId', () => {
  it('leaves short ids alone', () => {
    // Arrange: inputs are inline
    // Act
    const threeChars = shortenId('abc');
    const fifteenChars = shortenId('a'.repeat(15));
    // Assert
    expect(threeChars).toBe('abc');
    expect(fifteenChars).toBe('a'.repeat(15));
  });

  it('keeps head and tail of long ids', () => {
    // Arrange: inputs are inline
    // Act
    const shortened = shortenId('0123456789abcdefghijklmnop');
    // Assert
    expect(shortened).toBe('0123456789…mnop');
  });
});
