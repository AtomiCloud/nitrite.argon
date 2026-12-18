# PII masking (staff views)

Staff never see another customer's personal details by default. zinc masks them (names, passport numbers, emails,
PayNow numbers, ticket links) for anyone who is not the owner of the data; argon only labels what zinc sent and
offers the audited ways to see the real values.

## What the screens do

- Masked values show with a lock and a "Masked" hint (`PiiText`, `src/features/pii/pii-text.tsx`).
- **Reveal details** (`RevealButton` + `RevealDialog`): staff type the customer's username exactly as the customer
  gave it in their support request (sent exactly as typed, never trimmed or case-folded), a reason chosen from a fixed
  list (`support_request`, `refund_or_payout`, `ticket_issue`, `fraud_review`, `legal_request`) and an optional note
  of up to 200 characters that zinc never lists. zinc compares it and audits the attempt; a match returns that ONE
  user's unmasked bundle, valid for five minutes. A wrong username (or an unknown user) reads the same and hints
  nothing; five attempts per staff member per ten minutes.
- **Scoped access without a username** for staff tasks, status-gated and audited by zinc:
  - booking in `RequireManualIntervention`: show the passenger to complete it by hand (`manual_intervention`);
  - `Completed` booking: show the ticket and passenger to repair it (`ticket_repair`), and replace the ticket with the
    "Repair ticket" dialog (`POST Admin/booking/{id}/ticket-repair`, multipart file + optional numbers);
  - `Terminated` / `Refunded` booking: show the passenger to handle the refund (`terminate_refund`);
  - PayNow withdrawal with a manual payout due: "Show payout number" in the manual-complete dialog.
- Revealed values live in React state only (`reveal-provider.tsx`): never localStorage, sessionStorage, the URL or a
  cache. They hide again at their expiry, when the route changes, or with "Hide now". A bar at the bottom of the
  screen says what is revealed and counts down.
- Staff cannot search or sort by masked fields (zinc answers 400): the name / passport / email search boxes and the
  two sort options are hidden for staff on other users' data, and old links carrying those filters are ignored.
  Search by username or user id.
- **PII access log** (`/pii-access-log`, admin only): who unmasked whose details, when, why and how it ended.
- Customers always see their own data unmasked and have no reveal controls.

## For developers

- A new admin screen that shows another user's personal data: wrap the value in `PiiText` (`masked` from
  `isMaskedFor(actor, subjectUserId)`), overlay reveals with `useRevealedBooking` / `useRevealedPassenger` /
  `useRevealedEmail`, and never save a masked value back (the passenger edit button waits for the reveal).
- `tests/mock-zinc/pii.mjs` is the mock of the whole contract. Its mask functions are copied 1:1 from zinc's
  `Domain/Pii/PiiMask.cs`; `pii.test.ts` holds zinc's tables.
