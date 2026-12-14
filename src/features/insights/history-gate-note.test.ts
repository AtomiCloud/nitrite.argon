import { describe, expect, it } from 'vitest';
import { HISTORY_GATE_CUTOFF_MONTH, HISTORY_GATE_CUTOFF_YEAR, isBeforeHistoryGate } from './history-gate-note';

describe('isBeforeHistoryGate', () => {
  it('flags months before June 2026', () => {
    // Arrange: inputs are inline
    // Act
    const dec2025 = isBeforeHistoryGate({ year: 2025, month: 12 });
    const jan2026 = isBeforeHistoryGate({ year: 2026, month: 1 });
    const may2026 = isBeforeHistoryGate({ year: 2026, month: 5 });
    // Assert
    // sanity-check the constants so future drift is caught here too —
    // bumping them silently breaks the hint on every page
    expect(HISTORY_GATE_CUTOFF_YEAR).toBe(2026);
    expect(HISTORY_GATE_CUTOFF_MONTH).toBe(6);

    expect(dec2025).toBe(true);
    expect(jan2026).toBe(true);
    expect(may2026).toBe(true);
  });

  it('does NOT flag months on or after the cutoff', () => {
    // Arrange: inputs are inline
    // June 2026 is the first fully-visible month for non-owners; showing
    // the note at exactly that point would be wrong (the data is in)
    // Act
    const june2026 = isBeforeHistoryGate({ year: 2026, month: 6 });
    const july2026 = isBeforeHistoryGate({ year: 2026, month: 7 });
    const jan2027 = isBeforeHistoryGate({ year: 2027, month: 1 });
    // Assert
    expect(june2026).toBe(false);
    expect(july2026).toBe(false);
    expect(jan2027).toBe(false);
  });

  it('returns false when no range is picked yet', () => {
    // Arrange: inputs are inline
    // the admin hasn't asked to see anything; the note would be
    // premature and confusing
    // Act
    const fromNull = isBeforeHistoryGate(null);
    const fromUndefined = isBeforeHistoryGate(undefined);
    // Assert
    expect(fromNull).toBe(false);
    expect(fromUndefined).toBe(false);
  });
});
