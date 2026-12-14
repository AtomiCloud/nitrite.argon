import { describe, expect, it } from 'vitest';
import { queueView } from './queue';

describe('queueView', () => {
  it('no data or no position → nothing to show', () => {
    // Arrange: inputs are inline
    // Act
    const withoutData = queueView(null, false);
    const withoutPosition = queueView({ position: null, total: 4 }, false);
    // Assert
    expect(withoutData).toEqual({ kind: 'gone' });
    expect(withoutPosition).toEqual({ kind: 'gone' });
  });
  it('position 1 is "you are next"', () => {
    // Arrange: inputs are inline
    // Act
    const view = queueView({ position: 1, total: 6, priorityTotal: 2, normalTotal: 4 }, false);
    // Assert
    expect(view).toEqual({ kind: 'next' });
  });
  it('priority booking: combined position is its priority position', () => {
    // Arrange: inputs are inline
    // Act
    const view = queueView({ position: 2, total: 5, priorityTotal: 2, normalTotal: 3 }, true);
    // Assert
    expect(view).toMatchObject({
      kind: 'split',
      position: 2,
      total: 2,
    });
  });
  it('standard booking: position minus the priority bookings ahead', () => {
    // Arrange: inputs are inline
    // Act
    const view = queueView({ position: 5, total: 6, priorityTotal: 2, normalTotal: 4 }, false);
    // Assert
    expect(view).toMatchObject({
      kind: 'split',
      position: 3,
      total: 4,
      priorityTotal: 2,
      normalTotal: 4,
    });
  });
  it('old zinc without the split → combined position', () => {
    // Arrange: inputs are inline
    // Act
    const view = queueView({ position: 3, total: 9 }, true);
    // Assert
    expect(view).toEqual({ kind: 'combined', position: 3, total: 9 });
  });
});
