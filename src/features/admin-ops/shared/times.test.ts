import { describe, expect, it } from 'vitest';
import { leadTimeResponseToSelection, leadTimeSelectionToRequest } from './lead-time';
import { HALF_HOURS, withValue } from './times';

describe('times', () => {
  it('lists 48 half-hour slots in HH:mm:ss', () => {
    // Arrange: nothing to set up; the exported constant itself is under test
    // Act
    // the constant is read as it is; there is no call to make
    // Assert
    expect(HALF_HOURS).toHaveLength(48);
    expect(HALF_HOURS[0]).toBe('00:00:00');
    expect(HALF_HOURS[1]).toBe('00:30:00');
    expect(HALF_HOURS[47]).toBe('23:30:00');
  });

  it('keeps a retired saved value selectable', () => {
    // Arrange: inputs are inline
    // Act
    const withRetired = withValue(HALF_HOURS, '07:15:00');
    const withListed = withValue(HALF_HOURS, '07:30:00');
    const withNone = withValue(HALF_HOURS, null);
    // Assert
    expect(withRetired[0]).toBe('07:15:00');
    expect(withListed).toBe(HALF_HOURS);
    expect(withNone).toBe(HALF_HOURS);
  });
});

describe('lead time', () => {
  it('round trips the select value', () => {
    // Arrange: inputs are inline
    // Act
    const selection = leadTimeResponseToSelection(24);
    const request = leadTimeSelectionToRequest(true, '24');
    // Assert
    expect(selection).toBe('24');
    expect(request).toBe(24);
  });

  it('is null when off, empty or not a number', () => {
    // Arrange: inputs are inline
    // Act
    const fromNull = leadTimeResponseToSelection(null);
    const whenOff = leadTimeSelectionToRequest(false, '24');
    const fromJunk = leadTimeSelectionToRequest(true, 'x');
    const fromUndefined = leadTimeSelectionToRequest(true, undefined);
    // Assert
    expect(fromNull).toBeUndefined();
    expect(whenOff).toBeNull();
    expect(fromJunk).toBeNull();
    expect(fromUndefined).toBeNull();
  });
});
