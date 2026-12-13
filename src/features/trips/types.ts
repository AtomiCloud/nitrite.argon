/** Who is acting. Non-admins scope every booking/passenger call to their own id (zinc enforces it). */
export interface Actor {
  isAdmin: boolean;
  /** the signed-in user's own id */
  userId: string;
}

/** `{userId}` scope for owner-or-admin calls: admins omit it. */
export function ownerScope(actor: Actor): { userId?: string } {
  return actor.isAdmin ? {} : { userId: actor.userId };
}
