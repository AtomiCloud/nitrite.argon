import type { CreateUserReq, UpdateUserReq } from '@/lib/api/core/data-contracts';

/**
 * Marketing consent: opt-in to marketing about OTHER products from DurianCloud and its network. zinc stores it on the
 * account (`marketingConsent`, default false; `marketingConsentAt` = when the choice last changed, null = never decided).
 * It is separate from the Terms/Privacy acceptance and from booking emails (`emailNotifications`): never derive one from
 * another.
 */

/** Anything but an explicit true is OFF: a missing value is "never opted in" (the opposite default to booking emails). */
export function marketingConsentOn(value: boolean | null | undefined): boolean {
  return value === true;
}

/** The register form may be submitted without the marketing box: only Terms + Privacy gate it. */
export function canAcceptTerms(acceptTerms: boolean, acceptPrivacy: boolean): boolean {
  return acceptTerms && acceptPrivacy;
}

/** POST User body: the token-sync body plus the box, sent explicitly (false when unticked) so zinc records the choice. */
export function createUserBody(sync: UpdateUserReq, marketingConsent: boolean): CreateUserReq {
  return { ...sync, marketingConsent: marketingConsent === true };
}

/** "Last changed" date for the profile, or null when the user has never decided (or the value is not a date). */
export function marketingConsentDate(at: string | null | undefined): Date | null {
  if (!at) return null;
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? null : d;
}
