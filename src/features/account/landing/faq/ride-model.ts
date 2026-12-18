/**
 * Numbers of the KTMB ride, drawn once so the timeline, the gate rails and the
 * leads agree. They come from the FAQ's own copy (landing.faq.ktmb.q1 / q3):
 * "gates close strictly 20 minutes before departure" (Singapore to Johor),
 * "10 minutes" the other way, "in the queue at least 30 minutes before", and
 * the worked 9.45 example that arrives at 9.50. faq-copy.test.ts checks every
 * catalog still says these numbers.
 */
export const QUEUE_LEAD_MIN = 30;
export const GATE_CLOSE_MIN = { sgToJb: 20, jbToSg: 10 } as const;
/** The worked example in the copy: the 9.45 train reaches JB Sentral at 9.50 */
export const EXAMPLE_DEPARTURE_MIN = 9 * 60 + 45;
export const EXAMPLE_RIDE_MIN = 5;

export type RideTimeline = {
  queueBy: number;
  gatesClose: number;
  departs: number;
  arrives: number;
};

/** Minutes of the day for each stop of an SG -> JB ride that leaves at `departs`. */
export function rideTimeline(departs: number = EXAMPLE_DEPARTURE_MIN): RideTimeline {
  return {
    queueBy: departs - QUEUE_LEAD_MIN,
    // the customs run (both countries) starts as the gates close and ends at departure
    gatesClose: departs - GATE_CLOSE_MIN.sgToJb,
    departs,
    arrives: departs + EXAMPLE_RIDE_MIN,
  };
}

/**
 * Where the "gates close" marker sits on a rail that ends at departure, as 0..100 (% from the left).
 * The rail is as long as the longest closing time, so 10 minutes draws half as far from the train as 20.
 */
export function gateMarkerPercent(minutesBefore: number, longest: number = GATE_CLOSE_MIN.sgToJb): number {
  const clamped = Math.min(Math.max(minutesBefore, 0), longest);
  return 100 - (clamped / longest) * 100;
}

/** "9:15 AM" in the viewer's language, from minutes since midnight (UTC is only the carrier, no zone applies). */
export function clock(minutes: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(
    Date.UTC(2000, 0, 1, 0, minutes),
  );
}

/** "a swift 30-minute journey to your destination" (landing.faq.ktmb.q4.detail) */
export const JOURNEY_MIN = 30;
