import type { PassengerSummary } from './model';

/** Saved passengers matching what was typed (name, any case, any spacing); everyone when nothing is typed. */
export function filterPassengers(passengers: PassengerSummary[], query: string): PassengerSummary[] {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return passengers;
  return passengers.filter(p => {
    const name = p.fullName.toLocaleLowerCase();
    return words.every(w => name.includes(w));
  });
}

/** The search box only earns its place once the list is long enough to scroll. */
export const SEARCH_FROM = 4;

/** Index to land on after an arrow / Home / End key, wrapping at the ends. `count` is the number of options. */
export function nextIndex(current: number, key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End', count: number): number {
  if (count === 0) return -1;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') return current < 0 ? 0 : (current + 1) % count;
  return current <= 0 ? count - 1 : current - 1;
}
