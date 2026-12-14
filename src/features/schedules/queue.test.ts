import { describe, expect, it } from 'vitest';
import { queueLevel } from './queue';

describe('queueLevel', () => {
  it('matches argon thresholds', () => {
    // Arrange: inputs are inline
    // Act
    const atZero = queueLevel(0);
    const atFour = queueLevel(4);
    const atFive = queueLevel(5);
    const atNine = queueLevel(9);
    const atTen = queueLevel(10);
    // Assert
    expect(atZero).toBe('short');
    expect(atFour).toBe('short');
    expect(atFive).toBe('busy');
    expect(atNine).toBe('busy');
    expect(atTen).toBe('veryBusy');
  });
});
