import { describe, expect, it } from 'vitest';
import { canTerminate, isEnded, isQueued, progress, statusTone } from './status';

// 12-12-2026 09:30 SGT = 01:30Z
const CUTOFF = Date.parse('2026-12-11T23:30:00Z'); // departure - 120 min

describe('canTerminate', () => {
  it('is true well before the 2h cutoff', () => {
    expect(canTerminate('12-12-2026', '09:30:00', new Date(CUTOFF - 3_600_000))).toBe(true);
  });
  it('is true exactly at the cutoff (argon: not isAfter)', () => {
    expect(canTerminate('12-12-2026', '09:30:00', new Date(CUTOFF))).toBe(true);
  });
  it('is false one second after the cutoff', () => {
    expect(canTerminate('12-12-2026', '09:30:00', new Date(CUTOFF + 1000))).toBe(false);
  });
  it('reads the departure as Singapore wall clock, not the runtime zone', () => {
    // 09:30 SGT is 01:30Z; at 01:00Z the cutoff (23:30Z the day before) has passed
    expect(canTerminate('12-12-2026', '09:30:00', new Date('2026-12-12T01:00:00Z'))).toBe(false);
  });
  it('is false without a date or time', () => {
    expect(canTerminate(null, '09:30:00')).toBe(false);
    expect(canTerminate('12-12-2026', undefined)).toBe(false);
  });
});

describe('status helpers', () => {
  it('queued = Pending, Buying, Recovering only', () => {
    expect(['Pending', 'Buying', 'Recovering'].every(isQueued)).toBe(true);
    expect(['Completed', 'Cancelled', 'RequireManualIntervention', null].some(isQueued)).toBe(false);
  });
  it('ended statuses', () => {
    expect(['Cancelled', 'Refunded', 'Terminated', 'Duplicate'].every(isEnded)).toBe(true);
    expect(isEnded('Completed')).toBe(false);
  });
  it('tones: unknown statuses degrade to neutral', () => {
    expect(statusTone('Completed')).toBe('success');
    expect(statusTone('Whatever')).toBe('neutral');
  });
});

describe('progress stepper', () => {
  it('Pending: first step current', () => {
    expect(progress('Pending')?.map(s => s.state)).toEqual(['current', 'upcoming', 'upcoming']);
  });
  it('Buying: queued done, buying current', () => {
    expect(progress('Buying')?.map(s => s.state)).toEqual(['done', 'current', 'upcoming']);
  });
  it('Recovering and RMI flag the buying step', () => {
    expect(progress('Recovering')?.map(s => s.state)).toEqual(['done', 'attention', 'upcoming']);
    expect(progress('RequireManualIntervention')?.[1]?.state).toBe('attention');
  });
  it('Completed: all done', () => {
    expect(progress('Completed')?.every(s => s.state === 'done')).toBe(true);
  });
  it('ended or unknown statuses have no stepper', () => {
    expect(progress('Cancelled')).toBeNull();
    expect(progress('Terminated')).toBeNull();
    expect(progress('Nope')).toBeNull();
  });
});
