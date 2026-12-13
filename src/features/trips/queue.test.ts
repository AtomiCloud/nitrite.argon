import { describe, expect, it } from 'vitest';
import { queueView } from './queue';

describe('queueView', () => {
  it('no data or no position → nothing to show', () => {
    expect(queueView(null, false)).toEqual({ kind: 'gone' });
    expect(queueView({ position: null, total: 4 }, false)).toEqual({ kind: 'gone' });
  });
  it('position 1 is "you are next"', () => {
    expect(queueView({ position: 1, total: 6, priorityTotal: 2, normalTotal: 4 }, false)).toEqual({ kind: 'next' });
  });
  it('priority booking: combined position is its priority position', () => {
    expect(queueView({ position: 2, total: 5, priorityTotal: 2, normalTotal: 3 }, true)).toMatchObject({
      kind: 'split',
      position: 2,
      total: 2,
    });
  });
  it('standard booking: position minus the priority bookings ahead', () => {
    expect(queueView({ position: 5, total: 6, priorityTotal: 2, normalTotal: 4 }, false)).toMatchObject({
      kind: 'split',
      position: 3,
      total: 4,
      priorityTotal: 2,
      normalTotal: 4,
    });
  });
  it('old zinc without the split → combined position', () => {
    expect(queueView({ position: 3, total: 9 }, true)).toEqual({ kind: 'combined', position: 3, total: 9 });
  });
});
