import type { CartLine, CartMethod, CartQuote, CartSubmitResult, QuotedLine } from './model';

/** zinc wire shapes (BookingLinesQuote / BookingSubmitResponse), read defensively: only this adapter sees them. */
export type WireQuoteLine = {
  index?: number;
  price?: { final?: number } | null;
  priorityFee?: number;
  cost?: string;
  problems?: string[] | null;
};
export type WireLinesQuote = { lines?: WireQuoteLine[] | null; total?: string; message?: string };
export type WireSubmitResponse = {
  submissionId?: string;
  bookingIds?: string[] | null;
  lineCount?: number;
  total?: string;
};

type WireLineReq = {
  date: string;
  time: string;
  direction: string;
  passenger: { fullName: string; gender: string; passportExpiry: string; passportNumber: string };
  priority: boolean;
  expectedCost?: string;
};

export function toLineReq(l: CartLine, expectedCost?: string): WireLineReq {
  return {
    date: l.date,
    time: l.time,
    direction: l.direction,
    passenger: {
      fullName: l.passenger.fullName,
      gender: l.passenger.gender,
      passportExpiry: l.passenger.passportExpiry,
      passportNumber: l.passenger.passportNumber,
    },
    priority: l.priority,
    ...(expectedCost === undefined ? {} : { expectedCost }),
  };
}

/** `paymentMethod: "paynow"` quotes for PayNow (no saved card is needed or checked); the card is zinc's default. */
export const toQuoteBody = (lines: CartLine[], method?: CartMethod) => ({
  lines: lines.map(l => toLineReq(l)),
  ...(method === 'paynow' ? { paymentMethod: 'paynow' } : {}),
});

export const toSubmitBody = (lines: CartLine[], costs: string[], expectedTotal: string) => ({
  lines: lines.map((l, i) => toLineReq(l, costs[i])),
  expectedTotal,
});

function toQuotedLine(l: WireQuoteLine, i: number): QuotedLine {
  return {
    index: l.index ?? i,
    ticket: l.price?.final ?? 0,
    priorityFee: l.priorityFee ?? 0,
    cost: l.cost ?? '',
    problems: (l.problems ?? []).filter((p): p is string => typeof p === 'string'),
  };
}

export function toCartQuote(r: WireLinesQuote): CartQuote {
  const total = r.total ?? '';
  const n = Number(total);
  return { lines: (r.lines ?? []).map(toQuotedLine), total, totalAmount: Number.isFinite(n) ? n : 0 };
}

/** null when zinc's 200 is not a submission (no id / no bookings): the outcome is then UNKNOWN, not a success. */
export function toSubmitResult(r: WireSubmitResponse | null | undefined): CartSubmitResult | null {
  const ids = (r?.bookingIds ?? []).filter((x): x is string => typeof x === 'string' && x !== '');
  if (typeof r?.submissionId !== 'string' || r.submissionId === '' || ids.length === 0) return null;
  return { submissionId: r.submissionId, bookingIds: ids, lineCount: r.lineCount ?? ids.length, total: r.total ?? '' };
}
