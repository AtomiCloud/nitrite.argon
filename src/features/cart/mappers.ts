import type { CartLine, CartQuote, CartSubmitResult, QuotedLine } from './model';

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
  alternativeTimes?: string[];
  together?: true;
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
    // several times: left out when there are none, so an ordinary trip's request is byte-identical to before
    ...((l.alternativeTimes?.length ?? 0) > 0 ? { alternativeTimes: l.alternativeTimes } : {}),
    ...(l.together === true && (l.alternativeTimes?.length ?? 0) > 0 ? { together: true as const } : {}),
    ...(expectedCost === undefined ? {} : { expectedCost }),
  };
}

export const toQuoteBody = (lines: CartLine[]) => ({ lines: lines.map(l => toLineReq(l)) });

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
