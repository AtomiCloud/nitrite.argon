import { describe, expect, it } from 'vitest';
import { toZincDateString } from './dates';

describe('toZincDateString', () => {
  it("turns the date input value into zinc's dd-MM-yyyy", () => {
    expect(toZincDateString('2026-12-13')).toBe('13-12-2026');
    expect(toZincDateString('2027-01-05')).toBe('05-01-2027');
  });
  it('rejects anything else', () => {
    expect(toZincDateString('')).toBeNull();
    expect(toZincDateString('13-12-2026')).toBeNull();
    expect(toZincDateString('2026-12')).toBeNull();
  });
});
