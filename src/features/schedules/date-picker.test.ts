import { CalendarDate } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import { fromPickerDate, nextTravelDate } from './date-picker';

const today = new CalendarDate(2027, 3, 30);
const current = new CalendarDate(2027, 4, 2);

describe('fromPickerDate', () => {
  it('keeps the local calendar day with a 1-based month', () => {
    // Arrange
    const d = new Date(2027, 11, 31);
    // Act
    const result = fromPickerDate(d);
    // Assert
    expect(result.toString()).toBe('2027-12-31');
  });
});

describe('nextTravelDate', () => {
  it('takes the clicked day', () => {
    // Arrange
    const picked = new Date(2027, 4, 5);
    // Act
    const result = nextTravelDate(picked, current, today);
    // Assert
    expect(result.toString()).toBe('2027-05-05');
  });
  it('keeps the current date when the chosen day is clicked again (no clearing)', () => {
    // Arrange / Act
    const result = nextTravelDate(undefined, current, today);
    // Assert
    expect(result).toBe(current);
  });
  it('accepts today itself', () => {
    // Arrange
    const picked = new Date(2027, 2, 30);
    // Act
    const result = nextTravelDate(picked, current, today);
    // Assert
    expect(result.toString()).toBe('2027-03-30');
  });
  it('refuses a day before today', () => {
    // Arrange
    const picked = new Date(2027, 2, 29);
    // Act
    const result = nextTravelDate(picked, current, today);
    // Assert
    expect(result).toBe(current);
  });
});
