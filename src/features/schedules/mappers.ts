import type { SchedulePrincipalRes } from '@/lib/api/core/data-contracts';
import type { DaySchedule } from './model';

/** Adapter mapping: zinc schedule row -> the schedules-owned model. Only gateways call this. */
export function toDaySchedule(r: SchedulePrincipalRes): DaySchedule {
  return {
    date: r.date,
    confirmed: r.confirmed,
    jToWExcluded: r.jToWExcluded,
    wToJExcluded: r.wToJExcluded,
  };
}
