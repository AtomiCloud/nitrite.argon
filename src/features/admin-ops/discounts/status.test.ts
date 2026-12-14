import { describe, expect, it } from 'vitest';
import { DISCOUNT_MATCH_MODES, DISCOUNT_MATCH_TYPES, DISCOUNT_STATUSES, DISCOUNT_TYPES } from './status';

describe('discount status constants (argon status.ts)', () => {
  it('keeps argon values and order', () => {
    // Arrange: nothing to set up; the exported constant lists themselves are under test
    // Act
    // the lists are read as they are; there is no call to make
    // Assert
    expect(DISCOUNT_TYPES).toEqual(['Percentage', 'Flat']);
    expect(DISCOUNT_STATUSES).toEqual(['true', 'false']);
    expect(DISCOUNT_MATCH_MODES).toEqual(['All', 'Any', 'None']);
    expect(DISCOUNT_MATCH_TYPES).toEqual(['UserId', 'Role']);
  });
});
