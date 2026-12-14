import { describe, expect, it } from 'vitest';
import { toDaySchedule } from './mappers';

describe('toDaySchedule', () => {
  it('copies only the owned fields', () => {
    // Arrange
    const res = { date: '10-03-2027', confirmed: true, jToWExcluded: ['09:00:00'], wToJExcluded: null, extra: 1 };
    // Act
    const day = toDaySchedule(res as never);
    // Assert
    expect(day).toEqual({ date: '10-03-2027', confirmed: true, jToWExcluded: ['09:00:00'], wToJExcluded: null });
    expect(day).not.toHaveProperty('extra');
  });
});
