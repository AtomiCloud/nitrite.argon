import { describe, expect, it } from 'vitest';
import { canTerminate, isEnded, isQueued, progress, statusTone } from './status';

// 12-12-2026 09:30 SGT = 01:30Z
const CUTOFF = Date.parse('2026-12-11T23:30:00Z'); // departure - 120 min

describe('canTerminate', () => {
  it('is true well before the 2h cutoff', () => {
    // Arrange: inputs are inline
    // Act
    const terminable = canTerminate('12-12-2026', '09:30:00', new Date(CUTOFF - 3_600_000));
    // Assert
    expect(terminable).toBe(true);
  });
  it('is true exactly at the cutoff (argon: not isAfter)', () => {
    // Arrange: inputs are inline
    // Act
    const terminable = canTerminate('12-12-2026', '09:30:00', new Date(CUTOFF));
    // Assert
    expect(terminable).toBe(true);
  });
  it('is false one second after the cutoff', () => {
    // Arrange: inputs are inline
    // Act
    const terminable = canTerminate('12-12-2026', '09:30:00', new Date(CUTOFF + 1000));
    // Assert
    expect(terminable).toBe(false);
  });
  it('reads the departure as Singapore wall clock, not the runtime zone', () => {
    // Arrange: 09:30 SGT is 01:30Z; at 01:00Z the cutoff (23:30Z the day before) has passed
    // Act
    const terminable = canTerminate('12-12-2026', '09:30:00', new Date('2026-12-12T01:00:00Z'));
    // Assert
    expect(terminable).toBe(false);
  });
  it('is false without a date or time', () => {
    // Arrange: inputs are inline
    // Act
    const withoutDate = canTerminate(null, '09:30:00');
    const withoutTime = canTerminate('12-12-2026', undefined);
    // Assert
    expect(withoutDate).toBe(false);
    expect(withoutTime).toBe(false);
  });
});

describe('status helpers', () => {
  it('queued = Pending, Buying, Recovering only', () => {
    // Arrange
    const queued = ['Pending', 'Buying', 'Recovering'];
    const notQueued = ['Completed', 'Cancelled', 'RequireManualIntervention', null];
    // Act
    const queuedAreQueued = queued.every(isQueued);
    const othersAreQueued = notQueued.some(isQueued);
    // Assert
    expect(queuedAreQueued).toBe(true);
    expect(othersAreQueued).toBe(false);
  });
  it('ended statuses', () => {
    // Arrange
    const ended = ['Cancelled', 'Refunded', 'Terminated', 'Duplicate'];
    // Act
    const endedAreEnded = ended.every(isEnded);
    const completedIsEnded = isEnded('Completed');
    // Assert
    expect(endedAreEnded).toBe(true);
    expect(completedIsEnded).toBe(false);
  });
  it('tones: unknown statuses degrade to neutral', () => {
    // Arrange: inputs are inline
    // Act
    const completedTone = statusTone('Completed');
    const unknownTone = statusTone('Whatever');
    // Assert
    expect(completedTone).toBe('success');
    expect(unknownTone).toBe('neutral');
  });
});

describe('progress stepper', () => {
  it('Pending: first step current', () => {
    // Arrange
    const status = 'Pending';
    // Act
    const states = progress(status)?.map(s => s.state);
    // Assert
    expect(states).toEqual(['current', 'upcoming', 'upcoming']);
  });
  it('Buying: queued done, buying current', () => {
    // Arrange
    const status = 'Buying';
    // Act
    const states = progress(status)?.map(s => s.state);
    // Assert
    expect(states).toEqual(['done', 'current', 'upcoming']);
  });
  it('Recovering and RMI flag the buying step', () => {
    // Arrange: inputs are inline
    // Act
    const recoveringStates = progress('Recovering')?.map(s => s.state);
    const rmiBuyingStep = progress('RequireManualIntervention')?.[1]?.state;
    // Assert
    expect(recoveringStates).toEqual(['done', 'attention', 'upcoming']);
    expect(rmiBuyingStep).toBe('attention');
  });
  it('Completed: all done', () => {
    // Arrange
    const status = 'Completed';
    // Act
    const allDone = progress(status)?.every(s => s.state === 'done');
    // Assert
    expect(allDone).toBe(true);
  });
  it('ended or unknown statuses have no stepper', () => {
    // Arrange: inputs are inline
    // Act
    const cancelled = progress('Cancelled');
    const terminated = progress('Terminated');
    const unknown = progress('Nope');
    // Assert
    expect(cancelled).toBeNull();
    expect(terminated).toBeNull();
    expect(unknown).toBeNull();
  });
});
