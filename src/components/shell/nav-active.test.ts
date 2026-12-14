import { describe, expect, it } from 'vitest';
import { isActive } from './nav-active';

describe('isActive', () => {
  it('matches the path and its children, ignoring the query', () => {
    // Arrange: inputs are inline
    // Act
    const self = isActive('/bookings', '/bookings?userId=u1');
    const child = isActive('/bookings/123', '/bookings?userId=u1');
    const sibling = isActive('/bookingsx', '/bookings');
    // Assert
    expect(self).toBe(true);
    expect(child).toBe(true);
    expect(sibling).toBe(false);
  });
  it('puts checkout under Book, not Trips', () => {
    // Arrange: inputs are inline
    // Act
    const checkout = isActive('/bookings/purchase', '/schedules', ['/bookings/purchase']);
    const successPage = isActive('/bookings/purchase/success', '/bookings?userId=u', [], ['/bookings/purchase']);
    // Assert
    expect(checkout).toBe(true);
    expect(successPage).toBe(false);
  });
  it('only matches / exactly', () => {
    // Arrange: inputs are inline
    // Act
    const root = isActive('/', '/');
    const schedules = isActive('/schedules', '/');
    // Assert
    expect(root).toBe(true);
    expect(schedules).toBe(false);
  });
});
