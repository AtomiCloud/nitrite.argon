export type QueueLevel = 'short' | 'busy' | 'veryBusy';

/** argon countColor: <5 green, <10 yellow, otherwise red. */
export function queueLevel(total: number): QueueLevel {
  if (total < 5) return 'short';
  if (total < 10) return 'busy';
  return 'veryBusy';
}
