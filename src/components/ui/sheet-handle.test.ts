import { describe, expect, it } from 'vitest';
import { DISMISS_DISTANCE, shouldDismiss } from './sheet-handle';

describe('shouldDismiss', () => {
  it('closes after a long drag, however slow', () => {
    // Arrange: inputs are inline
    // Act
    const closes = shouldDismiss(DISMISS_DISTANCE, 2000);
    // Assert
    expect(closes).toBe(true);
  });
  it('closes after a short, fast flick', () => {
    // Arrange: 60px in 60ms is 1px/ms
    // Act
    const closes = shouldDismiss(60, 60);
    // Assert
    expect(closes).toBe(true);
  });
  it('springs back after a short, slow drag', () => {
    // Arrange: 60px in 1s
    // Act
    const closes = shouldDismiss(60, 1000);
    // Assert
    expect(closes).toBe(false);
  });
  it('never closes on an upward or zero drag', () => {
    // Arrange: inputs are inline
    // Act
    const up = shouldDismiss(-200, 50);
    const none = shouldDismiss(0, 50);
    // Assert
    expect(up).toBe(false);
    expect(none).toBe(false);
  });
});
