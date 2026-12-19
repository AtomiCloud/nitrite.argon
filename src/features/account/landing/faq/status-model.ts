import { TERMINATE_CUTOFF_MINUTES } from '@/features/trips/status';

export const TERMINATE_HOURS = TERMINATE_CUTOFF_MINUTES / 60;
export const OUTCOMES = [
  'queue',
  'underway',
  'waiting',
  'booked',
  'stopped',
  'refunded',
  'returned',
  'unavailable',
  'help',
] as const;
export const WORD_KEYS = [
  'priority',
  'standard',
  'timeslot',
  'preorder',
  'release',
  'secured',
  'cancel',
  'returnTicket',
] as const;
