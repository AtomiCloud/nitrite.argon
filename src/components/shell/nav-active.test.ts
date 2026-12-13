import { describe, expect, it } from 'vitest';
import { isActive } from './nav-active';

describe('isActive', () => {
  it('matches the path and its children, ignoring the query', () => {
    expect(isActive('/bookings', '/bookings?userId=u1')).toBe(true);
    expect(isActive('/bookings/123', '/bookings?userId=u1')).toBe(true);
    expect(isActive('/bookingsx', '/bookings')).toBe(false);
  });
  it('puts checkout under Book, not Trips', () => {
    expect(isActive('/bookings/purchase', '/schedules', ['/bookings/purchase'])).toBe(true);
    expect(isActive('/bookings/purchase/success', '/bookings?userId=u', [], ['/bookings/purchase'])).toBe(false);
  });
  it('only matches / exactly', () => {
    expect(isActive('/', '/')).toBe(true);
    expect(isActive('/schedules', '/')).toBe(false);
  });
});
