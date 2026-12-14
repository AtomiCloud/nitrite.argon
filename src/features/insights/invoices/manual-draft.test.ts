import { describe, expect, it } from 'vitest';
import { emptyManualInputs } from './invoices';
import { manualInputsFromDraft, type ManualDraft } from './manual-draft';

describe('manual invoice draft request boundary', () => {
  it('serializes signed decimal strings as numbers across every manual figure', () => {
    // Arrange
    const draft: ManualDraft = {
      ...emptyManualInputs(),
      netTransfers: '-55.25',
      priorityKept: { amount: '0.50', count: '2' },
      promotional: { amount: '3.25', count: '1' },
      duplicates: { refunded: '1.25', count: '1' },
      recovery: { freeBoosts: '2', tickets: '3' },
      surchargeCoverage: { withBreakdown: '9', total: '10' },
      surchargeLines: { jbw: [{ name: 'Discount', kind: 'discount', count: '2', delta: '-1.25' }] },
    };
    // Act
    const inputs = manualInputsFromDraft(draft);
    // Assert
    expect(inputs).toEqual({
      netTransfers: -55.25,
      priorityKept: { amount: 0.5, count: 2 },
      promotional: { amount: 3.25, count: 1 },
      duplicates: { refunded: 1.25, count: 1 },
      recovery: { freeBoosts: 2, tickets: 3 },
      surchargeCoverage: { withBreakdown: 9, total: 10 },
      surchargeLines: { jbw: [{ name: 'Discount', kind: 'discount', count: 2, delta: -1.25 }] },
    });
    // Building a request must not overwrite the strings the editor displays.
    expect(draft.netTransfers).toBe('-55.25');
    expect(draft.surchargeLines.jbw[0].delta).toBe('-1.25');
  });

  it('keeps partially typed values finite on the wire without mutating editor state', () => {
    // Arrange
    const draft: ManualDraft = {
      ...emptyManualInputs(),
      netTransfers: '-',
      priorityKept: { amount: '.', count: '' },
      surchargeLines: { jbw: [{ name: 'In progress', kind: 'policy', count: '', delta: '-.' }] },
    };
    // Act
    const inputs = manualInputsFromDraft(draft);
    // Assert
    expect(inputs.netTransfers).toBe(0);
    expect(inputs.priorityKept).toEqual({ amount: 0, count: 0 });
    expect(inputs.surchargeLines.jbw[0]).toMatchObject({ count: 0, delta: 0 });
    expect(draft.netTransfers).toBe('-');
    expect(draft.priorityKept.amount).toBe('.');
  });
});
