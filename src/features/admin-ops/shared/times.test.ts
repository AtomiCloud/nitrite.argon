import { describe, expect, it } from 'vitest';
import { leadTimeResponseToSelection, leadTimeSelectionToRequest } from './lead-time';
import { HALF_HOURS, withValue } from './times';

describe('times', () => {
  it('lists 48 half-hour slots in HH:mm:ss', () => {
    expect(HALF_HOURS).toHaveLength(48);
    expect(HALF_HOURS[0]).toBe('00:00:00');
    expect(HALF_HOURS[1]).toBe('00:30:00');
    expect(HALF_HOURS[47]).toBe('23:30:00');
  });

  it('keeps a retired saved value selectable', () => {
    expect(withValue(HALF_HOURS, '07:15:00')[0]).toBe('07:15:00');
    expect(withValue(HALF_HOURS, '07:30:00')).toBe(HALF_HOURS);
    expect(withValue(HALF_HOURS, null)).toBe(HALF_HOURS);
  });
});

describe('lead time', () => {
  it('round trips the select value', () => {
    expect(leadTimeResponseToSelection(24)).toBe('24');
    expect(leadTimeSelectionToRequest(true, '24')).toBe(24);
  });

  it('is null when off, empty or not a number', () => {
    expect(leadTimeResponseToSelection(null)).toBeUndefined();
    expect(leadTimeSelectionToRequest(false, '24')).toBeNull();
    expect(leadTimeSelectionToRequest(true, 'x')).toBeNull();
    expect(leadTimeSelectionToRequest(true, undefined)).toBeNull();
  });
});
