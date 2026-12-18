import { describe, expect, it } from 'vitest';
import { isActive, tabBarVisible } from './nav-active';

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

describe('tabBarVisible', () => {
  it('shows for registered viewers on normal pages', () => {
    // Arrange: inputs are inline
    // Act
    const shown = tabBarVisible(true, '/bookings');
    // Assert
    expect(shown).toBe(true);
  });
  it('is hidden on checkout and its success page, so the header menu takes over', () => {
    // Arrange: inputs are inline
    // Act
    const checkout = tabBarVisible(true, '/bookings/purchase');
    const success = tabBarVisible(true, '/bookings/purchase/success');
    // Assert
    expect(checkout).toBe(false);
    expect(success).toBe(false);
  });
  it('is hidden for guests and unregistered viewers', () => {
    // Arrange: inputs are inline
    // Act
    const guest = tabBarVisible(false, '/');
    // Assert
    expect(guest).toBe(false);
  });
});
