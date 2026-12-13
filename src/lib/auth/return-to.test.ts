import { describe, expect, it } from 'vitest';
import { safeReturnTo } from './return-to';

describe('safeReturnTo', () => {
  it('keeps relative paths with queries', () => {
    expect(safeReturnTo('/schedules?date=01-01-2027&direction=WToJ')).toBe('/schedules?date=01-01-2027&direction=WToJ');
  });
  it('rejects absolute and protocol-relative URLs', () => {
    expect(safeReturnTo('https://evil.example')).toBe('/');
    expect(safeReturnTo('//evil.example')).toBe('/');
    expect(safeReturnTo('/\\evil.example')).toBe('/');
  });
  it('defaults to / when missing', () => {
    expect(safeReturnTo(null)).toBe('/');
    expect(safeReturnTo('')).toBe('/');
  });
});
