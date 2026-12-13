import type { ManualInputs } from './invoices';

/** Keep numeric keystrokes intact, including the intermediate '-' and '.'. */
type NumericDraft<T> = T extends number
  ? number | string
  : T extends (infer Item)[]
    ? NumericDraft<Item>[]
    : T extends object
      ? { [Key in keyof T]: NumericDraft<T[Key]> }
      : T;

export type ManualDraft = NumericDraft<ManualInputs>;
export type ManualPriceLine = ManualDraft['surchargeLines'][string][number];

function number(value: number | string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Coerce only at the request boundary, before the unchanged invoice assembly. */
export function manualInputsFromDraft(draft: ManualDraft): ManualInputs {
  return {
    surchargeLines: Object.fromEntries(
      Object.entries(draft.surchargeLines).map(([route, lines]) => [
        route,
        lines.map(line => ({ ...line, count: number(line.count), delta: number(line.delta) })),
      ]),
    ),
    surchargeCoverage: {
      withBreakdown: number(draft.surchargeCoverage.withBreakdown),
      total: number(draft.surchargeCoverage.total),
    },
    priorityKept: { amount: number(draft.priorityKept.amount), count: number(draft.priorityKept.count) },
    promotional: { amount: number(draft.promotional.amount), count: number(draft.promotional.count) },
    netTransfers: number(draft.netTransfers),
    duplicates: { count: number(draft.duplicates.count), refunded: number(draft.duplicates.refunded) },
    recovery:
      draft.recovery === null
        ? null
        : { freeBoosts: number(draft.recovery.freeBoosts), tickets: number(draft.recovery.tickets) },
  };
}
