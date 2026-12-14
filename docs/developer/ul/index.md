# Ubiquitous language

Terms by bounded context. "Domain" names mirror zinc; "presentation" types are argon-only view data.

## Schedules

| Term           | Meaning                                                                      | Where                         |
| -------------- | ---------------------------------------------------------------------------- | ----------------------------- |
| Direction      | `JToW` (JB to Woodlands) or `WToJ`.                                          | `features/schedules/query.ts` |
| Timing         | A scheduled departure time in the timetable for a direction.                 | zinc `Timing`                 |
| Slot           | One bookable departure on a date (timing minus exclusions and cutoff).       | domain, `load.ts` `Slot`      |
| Queue count    | How many pending bookings sit on a slot.                                     | presentation `SlotCount`      |
| Release        | KTMB opening a date or time for sale; not-yet-released slots are pre-orders. | `lib/release.ts`              |
| Booking cutoff | 3 hours before departure (Singapore time); slots inside it are hidden.       | `lib/time/singapore.ts`       |

## Booking and trips

| Term      | Meaning                                                             | Where               |
| --------- | ------------------------------------------------------------------- | ------------------- |
| Booking   | A paid request for a seat on a slot; Pending, Completed, Cancelled. | zinc `Booking`      |
| Passenger | A saved traveller (name, passport) reusable across bookings.        | `features/trips`    |
| Priority  | Paid option to move up the queue.                                   | `features/purchase` |

## Money

| Term       | Meaning                                                      | Where                |
| ---------- | ------------------------------------------------------------ | -------------------- |
| Wallet     | A user's balance in SGD.                                     | `features/money`     |
| Deposit    | Top-up through hosted checkout (sandbox only outside prod).  | `features/money`     |
| Withdrawal | Payout or refund request, reviewed by an admin.              | `features/money`     |
| Fee        | Charge on deposits or bookings, defined in admin Fees.       | `features/admin-ops` |
| Discount   | Admin rule matching date, time, day, direction or lead time. | `features/admin-ops` |

## Presentation versus domain

Generated `data-contracts` are transport DTOs. Feature code should read them only in `load.ts` and adapters; view
models (`SlotCount`, `ReleaseInfo`, `Slot`) are owned by the feature.
