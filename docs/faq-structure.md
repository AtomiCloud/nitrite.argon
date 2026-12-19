# FAQ structure: findings and plan

> This records the earlier FAQ design. See [the current illustrated guide](screens/painted-everywhere/README.md) for the layout and review captures.

Owner ask: "some of the structure of the FAQ is bad … some of these boxes really just confused people more".
Scope: structure and presentation only. Every fact stays (wording may get shorter, never different).
Screens: `docs/screens/faq-structure/` (`*-before-*` = old, `*-after-*` = new, 390 and 1440 wide).

## What good FAQs do (research, short)

- **Group by topic, label each group** (NN/g "FAQs still deliver great value"; Mobbin: Zendesk, MasterClass, Klarna,
  YLLW all show short group labels with plain questions under them). Groups help people skip what is not theirs.
- **Answer first, in the first line** (NN/g "inverted pyramid"; GOV.UK content design: front-load).
- **Do not nest accordions; avoid hiding the rest of an answer behind a second toggle** (NN/g "Accordions on desktop":
  nesting adds clicks and lost context; GOV.UK Accordion: only for content people need a part of, never inside another).
- **Tables only for real tabular data, not for a yes/no matrix or one-column lists** (GOV.UK Table: "don't use tables
  for layout"; on phones GOV.UK uses a Summary list: one key, one value, stacked).
- **Explain a status as a path, not a grid** (Mobbin: ZARA's order stepper Bought → Sent → Ready; Nike states the rule
  beside the action: "Orders can be cancelled within 30 minutes").
- **One visual language**: plain text on the page, step lists for order, a short "term → meaning" list for words.
  No card-inside-a-card (NYT cancel page: heading + one short paragraph per option).

## What confuses today (audit at 390 and 1440)

| Box today                                                                 | Why it confuses                                                   | Replaced by                                                                                                                              |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Two flat groups ("About the service", "Riding the KTMB shuttle")          | Refund, privacy and statuses are mixed with "why buy"             | 5 groups by the moment: **Before you book · While you wait · After you book · Money and refunds · Account and privacy**, with a jump row |
| "More detail" toggle inside every answer                                  | A second accordion; it mostly repeated the visual above it        | Gone. Unique facts move into the answer as short lines; repeats are dropped                                                              |
| Why buy: card with 4 rows + a dashed example box inside it + ticket icons | Box in a box in an accordion; ticket icons need decoding          | Four icon rows on the page, the queue example as 3 numbered steps                                                                        |
| Change order: Cancel/Terminate yes/no matrix (10 chips, mostly "No")      | You have to cross-read a grid to learn 2 rules                    | "By status" list: Pending → you can cancel; Completed → you can terminate; the rest → nothing to change                                  |
| Refunds: 8-row table, each row a status chip + outcome chip + 2 lines     | Chip soup; three rows say the same thing                          | Grouped by the moment: before we buy, after we buy, ended without a ticket (one row for 3 statuses), being checked; then "Good to know"  |
| Glossary: 2 tables (9 statuses + 8 words) in one answer                   | Long table, statuses in no story order                            | Split in two answers: statuses as a path (usual path / how it can end / less common), words as a term list                               |
| Privacy: 5 boxed tiles + 3-column table + 10 hidden bullets               | Boxes and a table for a list; the hidden bullets repeat the tiles | Icon list (no boxes) + "who gets your data" list (name, what, why)                                                                       |
| Timeslots: tick-mark chart + table of the same times                      | Two views of one list; ticks are hard to read                     | Two plain time lists, one per direction                                                                                                  |
| Gates: two to-scale rails with a legend                                   | A chart for two numbers already in the lead                       | The lead alone (two numbers, one line)                                                                                                   |
| Why train: 3-column table + dashed "30 min" box                           | A table for two comparisons                                       | Two "term → train / other modes" pairs + the 30-minute line                                                                              |
| Ride: timeline in a card + hidden bullets repeating it                    | Repeat                                                            | Same timeline, no card, no repeat                                                                                                        |

## Rules for the new FAQ

- Questions open on the bold one-line answer, then at most one simple visual (steps, list, or chips).
- No boxes inside an answer, no tables, no nested toggles. Phone and desktop show the same single column.
- 16px text, short lines, 44px tap targets; en, ms and zh keep the same keys.

## Copy: what moved, what was dropped (facts unchanged)

- Dropped only exact repeats: the "More detail" bullets that restated a step, a row or a lead already on screen
  (how it works, change order, ride, why train), the refund bullets "money goes back to the original card" and
  "we keep our termination fee" (both are the Terminated row), and the per-row reasons for Cancelled, Refunded and
  Duplicate in the refund answer (one row now says "Not charged · any hold is released"; each reason stays in the
  status answer). "Booking a train is a reliable choice" was a slogan, not a fact; the lead says why.
- Kept by moving into the answer: "all day" (we check KTMB), "whenever you like" (order status), the example's date,
  time and direction, AWS encrypted volumes and S3, and the two staff-access lines.
- New short copy (en, ms, zh): the five group names, the status and words questions, the "by status" lines for
  change order, the four refund moments and "Good to know".
- The change-order rows keep the old table's explicit "No": every status other than Pending and Completed says
  "You cannot cancel or terminate" (pinned per language in `faq-copy.test.ts`).
