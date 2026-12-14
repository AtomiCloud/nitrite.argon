import { describe, expect, it } from 'vitest';
import { toZincDateString } from './dates';

describe('toZincDateString', () => {
  it("turns the date input value into zinc's dd-MM-yyyy", () => {
    // Arrange: inputs are inline
    // Act
    const december = toZincDateString('2026-12-13');
    const january = toZincDateString('2027-01-05');
    // Assert
    expect(december).toBe('13-12-2026');
    expect(january).toBe('05-01-2027');
  });
  it('rejects anything else', () => {
    // Arrange: inputs are inline
    // Act
    const empty = toZincDateString('');
    const alreadyZinc = toZincDateString('13-12-2026');
    const monthOnly = toZincDateString('2026-12');
    // Assert
    expect(empty).toBeNull();
    expect(alreadyZinc).toBeNull();
    expect(monthOnly).toBeNull();
  });
});
