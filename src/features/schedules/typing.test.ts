import { describe, expect, it } from 'vitest';
import { toSlotCount } from './typing';

describe('toSlotCount', () => {
  it('maps a full new-zinc row into total + split', () => {
    // Arrange: inputs are inline
    // Act
    const count = toSlotCount({ ticketsNeeded: 15, priority: 3, normal: 12 });
    // Assert
    expect(count).toEqual({
      total: 15,
      priority: 3,
      normal: 12,
    });
  });

  it('keeps a zero split (0 priority is a real value, not absence)', () => {
    // Arrange: inputs are inline
    // Act
    const count = toSlotCount({ ticketsNeeded: 12, priority: 0, normal: 12 });
    // Assert
    expect(count).toEqual({ total: 12, priority: 0, normal: 12 });
  });

  it('falls back to total-only on old-zinc rows without the split', () => {
    // Arrange: inputs are inline
    // Act
    const count = toSlotCount({ ticketsNeeded: 7 });
    // Assert
    expect(count).toEqual({ total: 7, priority: null, normal: null });
  });

  it('drops a half-present split', () => {
    // Arrange: inputs are inline
    // Act
    const priorityOnly = toSlotCount({ ticketsNeeded: 7, priority: 2 });
    const normalOnly = toSlotCount({ ticketsNeeded: 7, normal: 5 });
    // Assert
    expect(priorityOnly).toEqual({ total: 7, priority: null, normal: null });
    expect(normalOnly).toEqual({ total: 7, priority: null, normal: null });
  });

  it('drops a split that does not add up to the total', () => {
    // Arrange: inputs are inline
    // Act
    const count = toSlotCount({ ticketsNeeded: 7, priority: 2, normal: 3 });
    // Assert
    expect(count).toEqual({ total: 7, priority: null, normal: null });
  });

  it('a missing row is an empty slot', () => {
    // Arrange: inputs are inline
    // Act
    const count = toSlotCount(undefined);
    // Assert
    expect(count).toEqual({ total: 0, priority: null, normal: null });
  });
});
