import { describe, expect, it } from 'vitest';
import type { ApiResult } from '@/lib/api/problem';
import { loadSlotChips, type SlotChipsPort } from './chips-api';

const ok = <T>(data: T): ApiResult<T> => ({ ok: true, data });
const failure = { kind: 'unavailable' as const, code: 'x', status: 503, title: 'Down', message: 'Down' };

// 2027-03-11 06:00 Singapore time: the 3 hour cutoff is 09:00
const NOW = new Date('2027-03-10T22:00:00Z');
const port = (over: Partial<SlotChipsPort> = {}): SlotChipsPort => ({
  daySchedule: async () => ok({ confirmed: true, wToJExcluded: ['10:45:00'], jToWExcluded: [] }),
  timetable: async () => ok(['08:30:00', '09:30:00', '10:45:00', '12:00:00', '14:00:00']),
  prices: async (_d, _dir, times) =>
    ok(times.map(time => ({ time, baseCost: 12, subtotal: 12, final: time === '09:30:00' ? 10.8 : 12 }))),
  ...over,
});

describe('loadSlotChips', () => {
  it('hides what is past the 3h cutoff or not running, and disables a different price', async () => {
    // Arrange
    const q = { date: '11-03-2027', direction: 'WToJ' as const, time: '12:00:00' };
    // Act
    const r = await loadSlotChips(port(), q, NOW);
    // Assert
    if (!r.ok) throw new Error('expected ok');
    expect(r.data.chips.map(c => [c.time, c.state])).toEqual([
      ['09:30:00', 'different'],
      ['14:00:00', 'ok'],
    ]);
  });

  it('passes a failed read on as the failure', async () => {
    // Arrange
    const p = port({ timetable: async () => ({ ok: false, problem: failure }) });
    // Act
    const r = await loadSlotChips(p, { date: '11-03-2027', direction: 'WToJ', time: '12:00:00' }, NOW);
    // Assert
    expect(r.ok).toBe(false);
  });
});
