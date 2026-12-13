import { describe, expect, it } from 'vitest';
import { queueLevel } from './queue';

describe('queueLevel', () => {
  it('matches argon thresholds', () => {
    expect(queueLevel(0)).toBe('short');
    expect(queueLevel(4)).toBe('short');
    expect(queueLevel(5)).toBe('busy');
    expect(queueLevel(9)).toBe('busy');
    expect(queueLevel(10)).toBe('veryBusy');
  });
});
