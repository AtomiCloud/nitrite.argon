import type {
  CostSummaryRes,
  CreateBookingReq,
  CreatePassengerReq,
  PassengerPrincipalRes,
  PriorityEligibilityRes,
} from '@/lib/api/core/data-contracts';
import type { CostSummary, PassengerDetails, PassengerSummary, PriorityEligibility, PurchaseOrder } from './model';

/** Adapter-side mappers between the generated zinc contracts and the owned purchase models. */

export function toCostSummary(res: CostSummaryRes): CostSummary {
  return {
    baseCost: res.baseCost,
    policyLines: (res.policyLines ?? []).map(l => ({ name: l.name ?? '', delta: l.delta })),
    subtotal: res.subtotal,
    discounts: (res.discounts ?? []).map(d => ({
      name: d.name ?? null,
      description: d.description ?? null,
      type: d.type ?? null,
      amount: d.amount,
    })),
    final: res.final,
    quote: res.quote ?? null,
  };
}

export function toPriorityEligibility(res: PriorityEligibilityRes): PriorityEligibility {
  return {
    eligible: res.eligible,
    fee: res.fee ?? null,
    free: res.free === true,
    slotCap: res.slotCap ?? null,
    slotsLeft: res.slotsLeft ?? null,
  };
}

export function toPassengerSummary(res: PassengerPrincipalRes): PassengerSummary {
  return {
    id: res.id,
    fullName: res.fullName ?? '',
    gender: res.gender ?? '',
    passportNumber: res.passportNumber ?? '',
    passportExpiry: res.passportExpiry ?? null,
  };
}

export function toCreatePassengerReq(p: PassengerDetails): CreatePassengerReq {
  return {
    fullName: p.fullName,
    gender: p.gender,
    passportNumber: p.passportNumber,
    passportExpiry: p.passportExpiry,
  };
}

export function toCreateBookingReq(o: PurchaseOrder): CreateBookingReq {
  return {
    date: o.date,
    time: o.time,
    direction: o.direction,
    expectedCost: o.expectedCost,
    passenger: toCreatePassengerReq(o.passenger),
    ...(o.paymentMethod ? { paymentMethod: o.paymentMethod } : {}),
  };
}
