import type { ViewerCard } from './payment-chip';

/** Who is acting. Non-admins scope every booking/passenger call to their own id (zinc enforces it). */
export interface Actor {
  isAdmin: boolean;
  /** the signed-in user's own id */
  userId: string;
  /** the viewer's own saved card, for the payment chips; null/absent when not known (an admin, cards off) */
  card?: ViewerCard;
}

/** `{userId}` scope for owner-or-admin calls: admins omit it. */
export function ownerScope(actor: Actor): { userId?: string } {
  return actor.isAdmin ? {} : { userId: actor.userId };
}
