import type { BookingQueueRes } from '@/lib/api/core/data-contracts';

export type QueueView =
  | { kind: 'gone' }
  | { kind: 'next' }
  | { kind: 'split'; priority: boolean; position: number; total: number; priorityTotal: number; normalTotal: number }
  | { kind: 'combined'; position: number; total: number };

/**
 * argon QueuePosition math. zinc >= 1.53 sends the priority/standard split;
 * older versions do not and we fall back to the combined position. The
 * priority queue is always served first, so a priority booking's combined
 * position IS its position in the priority queue, and a standard booking
 * sits (combined - priority bookings) deep in the standard queue.
 * position == null means the booking is no longer queued: show nothing.
 */
export function queueView(q: BookingQueueRes | null, priority: boolean): QueueView {
  if (q == null || q.position == null || q.total == null) return { kind: 'gone' };
  if (q.position === 1) return { kind: 'next' };
  if (q.priorityTotal != null && q.normalTotal != null) {
    return {
      kind: 'split',
      priority,
      position: priority ? q.position : q.position - q.priorityTotal,
      total: priority ? q.priorityTotal : q.normalTotal,
      priorityTotal: q.priorityTotal,
      normalTotal: q.normalTotal,
    };
  }
  return { kind: 'combined', position: q.position, total: q.total };
}
