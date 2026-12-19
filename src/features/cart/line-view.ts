import { fromZincDateString } from '@/features/purchase/schema';
import { LINE_PROBLEMS, type CartLine, type LineProblem } from './model';

/** The departure as a calendar date (zinc's dd-MM-yyyy is a local date, never a UTC instant). */
export const lineDate = (l: Pick<CartLine, 'date'>): Date => fromZincDateString(l.date) ?? new Date(0);

/** The message key under `cart.problems` for a reason code zinc sent; an unknown code gets the general line. */
export function problemKey(code: string): LineProblem | 'other' {
  return (LINE_PROBLEMS as readonly string[]).includes(code) ? (code as LineProblem) : 'other';
}

/** The latest travel date in the cart: a card must still be valid for it. */
export function latestTrip(lines: Pick<CartLine, 'date'>[]): Date | null {
  const ds = lines.map(lineDate).filter(d => d.getTime() > 0);
  return ds.length === 0 ? null : new Date(Math.max(...ds.map(d => d.getTime())));
}

/** A stable text for "these exact lines", to tell a quote for the cart on screen from an older one. */
export function cartSignature(lines: CartLine[]): string {
  return lines
    .map(l =>
      [
        l.date,
        l.time,
        l.direction,
        l.passenger.fullName,
        l.passenger.passportNumber,
        l.passenger.passportExpiry,
        l.passenger.gender,
        l.priority,
        (l.alternativeTimes ?? []).join(','),
        l.together === true,
      ].join('|'),
    )
    .join('\n');
}
