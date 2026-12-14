import { describe, expect, it } from 'vitest';
import { safeReturnTo } from './return-to';

describe('safeReturnTo', () => {
  it('keeps relative paths with queries', () => {
    // Arrange: inputs are inline
    // Act
    const target = safeReturnTo('/schedules?date=01-01-2027&direction=WToJ');
    // Assert
    expect(target).toBe('/schedules?date=01-01-2027&direction=WToJ');
  });
  it('rejects absolute and protocol-relative URLs', () => {
    // Arrange: inputs are inline
    // Act
    const absolute = safeReturnTo('https://evil.example');
    const protocolRelative = safeReturnTo('//evil.example');
    const backslash = safeReturnTo('/\\evil.example');
    // Assert
    expect(absolute).toBe('/');
    expect(protocolRelative).toBe('/');
    expect(backslash).toBe('/');
  });
  it('defaults to / when missing', () => {
    // Arrange: inputs are inline
    // Act
    const missing = safeReturnTo(null);
    const blank = safeReturnTo('');
    // Assert
    expect(missing).toBe('/');
    expect(blank).toBe('/');
  });
});
