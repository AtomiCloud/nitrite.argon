/** zinc stores the booking-email opt-out; a missing value means ON (argon: `!== false`). */
export function emailNotificationsOn(value: boolean | null | undefined): boolean {
  return value !== false;
}
