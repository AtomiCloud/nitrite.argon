# Mobbin component audit (step 1: audit only)

**What this is:** a per-component review of SnatcherSeal against best-in-class apps on Mobbin. It lists what to
polish, why (a cited reference), the files to change, and the effort.

**Rules this audit follows (owner's preference):**

- **BunnyBooker's structure stays.** Rows, not cards. The BB date picker. The BB landing flow. `bb-reference/` is the
  BB spec. Mobbin is used for **polish and detail only**: spacing, hierarchy, states, micro-interactions and phone
  ergonomics (tap targets of at least 44px, thumb reach, safe areas, keyboard).
- **SnatcherSeal brand tokens stay** (`src/app/globals.css`, `docs/DESIGN-REFS.md`). Nothing below adds a raw hex.
  The only new tokens are listed in [Token changes](#token-changes).
- **Every change cites a reference.** One change (the button `loading` prop) has no Mobbin reference and says so. The
  two bugs at the end need none.

**How to read it:**

- 15 families. Each family has four parts: (a) references, (b) current screens, ours and BB's, (c) ranked changes,
  (d) what not to change.
- Effort: **S** is under half a day, **M** is 1–2 days, **L** is more than 2 days.
- Changes are ranked by user impact. Impact is weighted to phones, because most customers book on a phone.

**References:** every reference is saved in the private Mobbin collection **"SnatcherSeal audit"**
([open](https://mobbin.com/collections/4c51ee2c-8be0-4a10-b566-a0b8ee8f192c/mobile/screens), 47 screens). Sizes in
the "why" lines are estimated from Mobbin previews (±10–15%).

**Screens:**

- Ours are from `origin/main` at `73df825` (release 1.10.1), mock zinc + fake auth. Desktop is 1440×1000 and phone is
  390×844. Regenerate with two runs, customer then admin:

  ```sh
  MOBBIN_AUDIT=1 pnpm exec playwright test --project=screens tests/e2e/mobbin-audit-screens.spec.ts
  MOBBIN_AUDIT=1 AUTH_MOCK_ROLES=admin,owner pnpm exec playwright test --project=screens tests/e2e/mobbin-audit-screens.spec.ts
  ```

- BB's are top crops of `bb-reference/screens`, under `docs/screens/mobbin-audit/bb/`.
- Full-page phone shots hide the fixed bottom bars. Without that, the bars would be stamped mid-page.

---

## Top 10 changes (whole app, by user impact)

| #   | Change                                                                                                        | Family              | Effort | Reference                     |
| --- | ------------------------------------------------------------------------------------------------------------- | ------------------- | ------ | ----------------------------- |
| 1   | Date picker on phones: 44px day cells, a "today" dot instead of a second filled day, struck-through past days | Date picker         | S      | Airbnb "When?", Booking.com   |
| 2   | Toasts on phones sit at the bottom above the tab bar, in brand style, with a real close target                | Toasts              | S      | Instagram, Klaviyo            |
| 3   | Booking status: one status pill plus one plain sentence, not a pile of 3–4 pills                              | Booking detail/rows | M      | Klook e-ticket, Stripe        |
| 4   | Checkout on phones: tapping the sticky total opens the price summary as a sheet                               | Checkout            | M      | Klook price sheet, Turo       |
| 5   | Card / Wallet choice shows a radio dot and its own detail line ("Visa •• 4242", "$48.50")                     | Payment methods     | M      | Airbnb method sheet, Gojek    |
| 6   | One field style: 48px on phones, same bottom edge as the date field, one error pattern, keyboard hints        | Inputs              | M      | Wealthfront, Airbnb add card  |
| 7   | Buttons: solid disabled style for every variant, 44px minimum on phones, 2px ink focus ring, `loading` prop   | Buttons             | S      | Wealthfront, Duolingo, Airbnb |
| 8   | Dialogs use the brand surface: 20px radius, display-font title, ink blurred overlay                           | Dialogs             | S      | Canva, Atoms                  |
| 9   | Loading skeletons match the real rows inside the same ink frame                                               | Loading             | M      | talabat, Mercury iOS          |
| 10  | Copy buttons with "Copied ✓" feedback on ticket no., booking no. and user ID                                  | Booking detail      | S      | Klook e-ticket, Mercury       |

---

## 1. Buttons

`src/components/ui/button.tsx`

**(a) References**

| Ref                                                                                  | Why it is the reference                                                                                                                   |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [Duolingo (iOS)](https://mobbin.com/screens/dd4176cc-8b60-49d2-bfa6-7f5f659dd262)    | Origin of our chunky buttons. The full-width CTA is about 48px tall with a 4px darker bottom edge, radius about 14px, and a bold label.   |
| [Turo (iOS)](https://mobbin.com/screens/bcee78d6-b1a5-4236-a4ac-2aba4c4c67ba)        | Bottom bar pairing total and CTA under the thumb. The CTA (about 120×48) keeps its size in the bar, and the secondary is a small outline. |
| [Wealthfront (iOS)](https://mobbin.com/screens/0ae32a6c-4925-4e04-9e01-37d0de7d1480) | Disabled is a solid grey fill with grey text, not a faded copy of the live button.                                                        |

**(b) Screens**

| Ours (desktop)                                                      | Ours (phone)                                                      | BB (phone)                                                           |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/buttons-desktop.png" width="420"> | <img src="../screens/mobbin-audit/buttons-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/buttons-phone.png" width="200"> |

**(c) Changes (ranked)**

1. **Disabled looks the same for every variant (S).** `default`, `catch` and `destructive` already use
   `bg-muted text-muted-foreground`. `outline`, `secondary` and `ghost` still fall back to `disabled:opacity-60`, which
   reads as "faded but live". Give them `disabled:bg-muted disabled:text-muted-foreground disabled:border-transparent
disabled:shadow-none`, and drop the blanket `opacity-60`. You can see the good case today on /costs: "Update Cost" is
   grey on grey. Ref: Wealthfront.
2. **Phone tap targets (S).**
   - `sm` (36px) is used for real actions on phones: "Change card" and "Add card" in checkout, and the policy edit and
     delete icons on /costs.
   - Make `sm` `h-11 md:h-9`, and `icon-sm` `size-11 md:size-9`. Keep `xs` and `icon-xs` for desktop-only admin rows.
   - Ref: Turo, where the small "Update" button sits in a 44pt row.
3. **Focus ring visible on navy and coral (S).**
   - Today: `focus-visible:ring-[3px] ring-ring/50`. That is navy at 50%, which disappears on a navy button and is weak
     on coral.
   - Use `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`, and drop the ring.
   - Ref: Airbnb add-card, a 2px dark focus edge.
4. **`loading` prop (S).**
   - Add `loading?: boolean`. It renders `Loader2 animate-spin` in place of the leading icon (or before the label),
     keeps the button's width (`min-w` measured from the label), and sets `aria-busy` and `disabled`.
   - It replaces the hand-rolled copies in `problem-state.tsx`, the checkout reactivate button, `cancel-dialog.tsx` and
     others.
   - _No Mobbin reference:_ the research found no good in-button spinner, only full-screen "processing" views. This is
     justified by our own repeated ad-hoc code.
5. **The main phone CTA uses `lg` (S).**
   - `lg` is `h-13` (52px) with a 4px bottom edge: change `shadow-[0_3px…]` to `0_4px` on `lg` only, and
     `active:translate-y-[4px]`.
   - Use it for "Snatch my ticket", "Review & book" and "Top up".
   - Ref: Duolingo (48px, 4px edge), Klook (52px sticky CTA).

**(d) Do not change:** the chunky press-in edge, the coral `catch` for the one main action, or the navy `default`.

---

## 2. Inputs / selects

`src/components/ui/{input,select,checkbox,label}.tsx`, new `src/components/ui/field-error.tsx`,
`src/features/money/ui.tsx`, `src/features/trips/passenger-form-dialog.tsx`

**(a) References**

| Ref                                                                                        | Why it is the reference                                                                                                        |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| [Wealthfront (iOS)](https://mobbin.com/screens/0ae32a6c-4925-4e04-9e01-37d0de7d1480)       | Inline errors that stay clear with several at once. Red border, then a ⚠ icon and 13px red text 6px below. Fields about 52px. |
| [Airbnb add card (iOS)](https://mobbin.com/screens/5bce7664-aaae-4302-9e57-e296b21bd0f4)   | Fields share one face. The focused field gets a 2px dark edge. A keyboard bar has next/prev and "Done".                        |
| [Microsoft Copilot (web)](https://mobbin.com/screens/5ec8414b-18af-4af0-9c07-b86d41322309) | A dropdown on a cream surface. Menu radius about 16, rows 40–44px, the selected item has a check on the right.                 |

**(b) Screens**

| Ours (desktop, passenger dialog)                                   | Ours (phone, checkout)                                                 | BB (desktop)                                                          |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/inputs-desktop.png" width="420"> | <img src="../screens/mobbin-audit/checkout-bar-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/inputs-desktop.png" width="420"> |

**(c) Changes (ranked)**

1. **One field face (S).**
   - Today `Input` and `SelectTrigger` are flat (2px border, no bottom edge). The `DatePicker` trigger and the time field
     have `shadow-[0_2px_0_0_var(--input)]`. In the passenger dialog the date field looks raised next to flat "Full
     Name".
   - Give `Input` and `SelectTrigger` the same `shadow-[0_2px_0_0_var(--input)]`. Focus: `border-primary` plus
     `shadow-[0_2px_0_0_var(--primary)]`.
   - Ref: Airbnb, where every field in the form shares one face.
2. **48px on phones (S).** `Input` and `SelectTrigger` default to `h-12 md:h-11`. This matches `DatePicker size="lg"`
   (48px), which forms already use. Ref: Wealthfront (about 52), Airbnb (about 56).
3. **One error pattern (M).**
   - New `<FieldError id>`: `text-[13px] font-medium text-destructive`, with a leading `CircleAlert size-4` and `mt-1.5`.
   - It is wired through `aria-describedby`, and the field gets `aria-invalid`. Use it in the passenger form, checkout
     passenger fields, withdrawal create and the admin dialogs.
   - Today errors are a mix of `text-destructive text-sm`, danger-soft boxes and toasts.
   - Ref: Wealthfront.
4. **Keyboard hints (S).**
   - Full name: `autoComplete="name" autoCapitalize="characters" enterKeyHint="next"`.
   - Passport number: `autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="next"`.
   - Amounts (deposit, withdrawal, admin cost): `inputMode="decimal"`.
   - Files: `passenger-form-dialog.tsx`, `checkout.tsx`, `money/deposit-view.tsx`, `money/create-withdrawal.tsx`.
   - Ref: Airbnb's keyboard next/done bar. The web cannot draw that bar, but `enterKeyHint` gives "Next" on the return key.
5. **Select value alignment (S).**
   - "Transaction Type" on /transactions centres its value, with the icon far left and the chevron far right (see
     `list-rows-desktop.png`).
   - Left-align the value next to the icon (`justify-start gap-2`, chevron `ml-auto`). File: `money/ui.tsx`.
   - Ref: Copilot, Wealthfront.
6. **Label is not the placeholder (S).**
   - Label "Search for transactions…" with placeholder "Search for transactions…". The same happens on /users and
     /passengers.
   - Short label ("Search"); placeholder shows an example ("e.g. Wallet top-up").
   - Ref: Wealthfront (label above, value inside).
7. **Checkbox (S).**
   - `size-4` (16px) with a `rounded-[4px]` 1px border is the smallest control in the app ("Save this passenger").
   - Make it `size-5 rounded-md border-2`, and give the whole `<label>` row `min-h-11`.
   - Ref: Turo, where the consent checkbox sits beside the CTA with a full-row target.
8. **Select menu (S).** `SelectContent` changes from `rounded-md border shadow-md` to
   `rounded-xl border-2 border-ink shadow-pop`. Items are `min-h-10`, with the check on the right. Ref: Copilot.

**(d) Do not change:** labels above fields (BB), the passport yellow "Take Note!" warning box (BB), or the M/F
gender control's place in the form.

---

## 3. Date picker popover

`src/components/ui/date-picker.tsx` only (`lib/time/date-picker.ts` logic untouched)

**(a) References**

| Ref                                                                                     | Why it is the reference                                                                                                      |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [Airbnb "When?" (iOS)](https://mobbin.com/screens/e090afc7-43f5-4bbf-b5d8-aacb554ed5ca) | Past days are grey **and struck through**, so "unavailable" does not rely on fading alone. Big phone cells, muted weekdays.  |
| [Booking.com (web)](https://mobbin.com/screens/47a1fdc2-b701-4a9f-8c34-9e6efcac6f51)    | Only the chosen days are filled, and range days in between get a soft band. While open, the date field gets a thick outline. |
| [Fabric (web)](https://mobbin.com/screens/61d0408b-1d29-4101-a911-61559750670f)         | A compact single-date popover. A small selected square, light days from other months.                                        |

**(b) Screens**

| Ours (desktop)                                                          | Ours (phone)                                                          | BB (phone)                                                               |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| <img src="../screens/mobbin-audit/date-picker-desktop.png" width="420"> | <img src="../screens/mobbin-audit/date-picker-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/date-picker-phone.png" width="200"> |

**(c) Changes (ranked)**

1. **44px day cells on phones (S).**
   - `day` and `day_button` are `h-9` (36px) at every size. BB's phone calendar cells are about 48px tall.
   - Use `h-11 sm:h-9`. The panel becomes `w-[min(22rem,calc(100vw-2rem))] sm:w-[18.5rem]`, so seven columns are each at
     least 44px wide.
   - The nav buttons already do `size-11 sm:size-9`.
   - Ref: Airbnb.
2. **"Today" stops looking like a second selection (S).**
   - Today (18) gets `bg-accent` plus a `border-ink/25` box. Next to the navy selected day (21) it reads as a second
     choice.
   - Replace it with a 4px `bg-catch` dot under the number: `after:absolute after:bottom-1 after:size-1 after:rounded-full`,
     with no fill or border.
   - Ref: Booking.com (only chosen days are filled).
3. **Past and disabled days are struck through (S).**
   - `group-data-[disabled=true]/day:opacity-35` changes to `text-muted-foreground/60 line-through decoration-1`.
   - Outside-month days keep `opacity-30` and no strike.
   - Ref: Airbnb.
4. **Trigger shows it is open (S).**
   - Add `aria-expanded:border-primary aria-expanded:ring-4 aria-expanded:ring-primary/15` to the trigger, the same as
     focus.
   - Today the trigger looks idle while its popover is open.
   - Ref: Booking.com.

**(d) Do not change:**

- BB's layout: ‹ month select, year select › header, a single month, Su-first weekdays, and the range in one popover.
- The schedules date strip, which already gives "Tomorrow / Sun 20 …" shortcuts, so no Fabric-style shortcut list.

---

## 4. Navigation: top bar and bottom tab bar

`src/components/shell/{site-header,bottom-nav,nav-link-item,account-menu,nav-icon}.tsx`

**(a) References**

| Ref                                                                                         | Why it is the reference                                                                                                     |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [Klook tab bar (iOS)](https://mobbin.com/screens/e26c7acb-617a-4c7e-b377-c8abf796aac6)      | One menu entry per screen. The active tab is a filled icon plus a coloured label. About 50pt plus the home-indicator inset. |
| [Booking.com header (web)](https://mobbin.com/screens/68fdfd81-ce30-4d59-96be-573e14fafc1d) | The account trigger shows it opens a menu. Rows about 42px with a 16px icon. "Sign out" is the last row, unstyled.          |
| [Klook header (web)](https://mobbin.com/screens/bca3a3f6-05e2-4fa2-ae1e-af8b67ba50ec)       | A light bar where the only filled element is the main action, the same setup as cream bar plus coral CTA.                   |

**(b) Screens**

| Ours (desktop, account menu)                                            | Ours (phone, account sheet)                                           | BB (phone, account menu)                                                 |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| <img src="../screens/mobbin-audit/nav-account-desktop.png" width="420"> | <img src="../screens/mobbin-audit/nav-account-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/nav-account-phone.png" width="200"> |

Ours, phone tab bar: <img src="../screens/mobbin-audit/nav-phone.png" width="200">

**(c) Changes (ranked)**

1. **One account entry on phones (S).**
   - When signed in and registered, the phone header's `≡` (`AccountMenu`, `md:hidden`) and the tab bar's "Account" open
     the same sheet.
   - Hide the header trigger below `md` when `nav.registered`, because the tab bar is shown. Keep it for guests, who
     have no tab bar.
   - Ref: Klook (one entry per screen).
2. **Active tab gets a filled icon (M).**
   - Today the active icon sits in a navy pill but keeps its outline glyph.
   - Add a `filled` variant to `nav-icon.tsx`: Lucide outline plus `fill-current` on the shapes that support it, or 4
     small SVGs. The active label becomes `text-foreground font-bold` (already), and inactive becomes
     `text-foreground/60` (from `text-muted-foreground`, for AA contrast on `bg-card/95`).
   - Ref: Klook.
3. **Desktop account trigger shows it is a menu (S).** Change the 40px initial circle to avatar plus a
   `ChevronDown size-3.5`, with `gap-1.5 rounded-full pl-1 pr-2`. Ref: Booking.com.
4. **Tab bar height token (S).**
   - Add `--tabbar-h: calc(3.75rem + env(safe-area-inset-bottom))` (see [tokens](#token-changes)).
   - The tab bar, the toaster offset and the page's bottom padding all read it, so nothing hides under the bar. Today
     the landing hero's coral CTA sits half under the bar at 390×844.
   - Ref: Instagram (toast 8pt above the bar).

**(d) Do not change:** the 4-tab set (Book · Trips · Wallet · Account), the top-bar balance sticker, BB's account
menu grouping (links, then language and theme, then log out at the bottom, in thumb reach), or the sheet
sliding from the right.

> Screenshot note: `中文` shows as tofu boxes in the phone sheet only because headless Chrome on the audit machine has
> no CJK font. Real phones render it. It is not a bug, so there is no change.

---

## 5. Tabs / segmented controls

`src/components/ui/{toggle-group,toggle,tabs}.tsx`, `src/components/shell/{language-picker,theme-picker}.tsx`,
`src/features/trips/list-filters.tsx`

**(a) References**

| Ref                                                                                          | Why it is the reference                                                                                              |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [Timeleft (iOS)](https://mobbin.com/screens/29e9b950-c08e-48e7-9e54-dc3b2aa8cdef)            | A segmented control on cream. A beige track about 44px, a white thumb inset 3px with a shadow, 15px semibold labels. |
| [Klook "My bookings" (iOS)](https://mobbin.com/screens/e89c0f89-056e-4ee6-8b83-2ff0e1faf38b) | Status tabs on a bookings list from a train/travel app. Short, clear active marker.                                  |
| [Snowflake (web)](https://mobbin.com/screens/0e4f7141-ecea-4c96-8cf9-0cb3a596afc2)           | Filter segments carry counts ("All budgets (0)"), so you know what is behind a tab before tapping.                   |

**(b) Screens**

| Ours (phone, status pills)                                                   | Ours (desktop, M/F + language/theme)                               | BB (phone, status filter)                                               |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/list-rows-bookings-phone.png" width="200"> | <img src="../screens/mobbin-audit/inputs-desktop.png" width="420"> | <img src="../screens/mobbin-audit/bb/tabs-chips-phone.png" width="200"> |

(Status pills are at the top of the bookings phone shot. Language/theme segments are in `nav-account-phone.png`.)

**(c) Changes (ranked)**

1. **Segmented = track plus thumb (M).**
   - `ToggleGroup` today draws separate bordered cells, with a navy-filled "on" cell. Examples: M/F, Allow/Deny,
     language, theme.
   - The navy cell reads like a pressed button.
   - New look:
     - track: `bg-secondary rounded-full p-1 h-11`.
     - item: `rounded-full text-foreground/60`.
     - `data-[state=on]`: `bg-card text-foreground border-2 border-ink shadow-pop-sm`. This is the Perk "selected =
       thick dark outline" already in DESIGN-REFS.
   - Ref: Timeleft.
2. **Counts on the bookings status pills (M, only if zinc returns counts).**
   - "Pending 2 · Buying 1". Render as a `tabular text-xs` count in a `bg-background/60 rounded-full px-1.5` bubble
     inside the pill.
   - If the list API has no per-status counts, skip this. Do not add requests for it.
   - Ref: Snowflake.
3. **Scroll hint on the pill row (S).**
   - The row is cut off on the right (good). Add `mask-image: linear-gradient(to right, #000 88%, transparent)` while it
     can scroll, so the cut reads as "more" rather than "clipped".
   - Ref: AllTrails chips (in §6).

**(d) Do not change:** the pill row for booking status (BB's status filter, made tappable), or the place of the
language and theme controls in the account menu.

---

## 6. Chips / badges

`src/components/data/status-badge.tsx`, `src/components/ui/badge.tsx`

**(a) References**

| Ref                                                                                          | Why it is the reference                                                                    |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Stripe Transactions (web)](https://mobbin.com/screens/f706524f-2964-47a5-ba06-4fdf75779e0f) | One status badge per row. About 20px, tinted fill plus a 1px tinted border, 12px medium.   |
| [AllTrails (iOS)](https://mobbin.com/screens/8055a633-91da-4d94-be7c-5081034b067c)           | Phone filter chips 36–40px, 8px gaps. The last chip is cut off to show the row scrolls.    |
| [OpenTable (iOS)](https://mobbin.com/screens/f71bc514-dd8d-4f79-9110-1ddc680b6b7f)           | The filter chip shows how many filters are on ("(4)"), and "Clear filters" is a text link. |

**(b) Screens**

| Ours (desktop, queue chips on rows)                                    | Ours (phone, booking rows)                                                   | BB (desktop, status)                                                      |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/tabs-chips-desktop.png" width="420"> | <img src="../screens/mobbin-audit/list-rows-bookings-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/tabs-chips-desktop.png" width="420"> |

**(c) Changes (ranked)**

1. **Badges hold their edge on cream (S).**
   - `StatusBadge` soft tones (`bg-success-soft` and others) melt into `bg-card` and the cream paper.
   - Add `ring-1 ring-inset ring-current/20`, and change `py-0.5` to `h-6` with `leading-none`, so badges are 24px and
     line up with 24px icons.
   - Ref: Stripe.
2. **One status, then words (M).** See §11 (1); the same rule applies to rows (`booking-row.tsx`). Ref: Stripe, Klook.
3. **`Badge` (shadcn) matches `StatusBadge` (S).**
   - `Badge` is `rounded-full px-2 py-0.5 text-xs font-medium` with a navy default. It is used for roles and tags on
     /users.
   - Same height (`h-6`), weight `font-bold`. `default` becomes `bg-primary-soft text-primary-soft-foreground`, so
     roles stop out-shouting status.
   - Ref: Stripe.

**(d) Do not change:** the leading colour dot on status badges (it carries tone for colour-blind users, together with
the label), or the filter "1 filter on · Clear filters" line, which already matches OpenTable.

---

## 7. Dialogs / sheets

`src/components/ui/{dialog,sheet,drawer}.tsx`, `src/features/trips/{cancel-dialog,delete-passenger-dialog}.tsx`

**(a) References**

| Ref                                                                                        | Why it is the reference                                                                                                    |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| [Atoms (iOS)](https://mobbin.com/screens/8cd2db8e-8735-40ca-82be-828bdea73cf5)             | A destructive confirm on cream with a coral button: 22pt bold title, stacked full-width buttons, grabber 36×5, 32pt close. |
| [Canva (web)](https://mobbin.com/screens/7ef0021b-0262-44d8-9217-54483d23b08b)             | Desktop confirm about 430px, radius 16, 24px padding, title as a question, **blurred** dim backdrop.                       |
| [Airbnb form sheet (iOS)](https://mobbin.com/screens/5bce7664-aaae-4302-9e57-e296b21bd0f4) | A form in a sheet with the keyboard up. The form stays fully visible above the keyboard.                                   |

**(b) Screens**

| Ours (desktop, cancel)                                              | Ours (phone, cancel)                                              | BB (phone, cancel)                                                   |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/dialogs-desktop.png" width="420"> | <img src="../screens/mobbin-audit/dialogs-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/dialogs-phone.png" width="200"> |

**(c) Changes (ranked)**

1. **Brand surface (S).**
   - `DialogContent` changes from `rounded-lg border p-6 shadow-lg bg-background` to
     `rounded-[1.25rem] border-2 border-ink bg-card p-6 shadow-pop-lg`.
   - This is the ticket and sticker family. Today the dialog is the one generic shadcn box left.
   - Ref: Canva (16px radius, 24px padding) and our own sticker system.
2. **Title in display type (S).**
   - `DialogTitle` changes from `text-lg font-semibold` (Figtree) to `font-display text-xl font-extrabold leading-tight`.
   - Every other title in the app is Bricolage.
   - Ref: Atoms (22pt bold), Canva (20px bold).
3. **Overlay (S).** `bg-black/60` changes to `bg-[color-mix(in_oklab,var(--ink)_55%,transparent)] backdrop-blur-[2px]`.
   That is ink, not black, so it is warmer on cream. Ref: Canva.
4. **Sheet close button (S).** `SheetPrimitive.Close` is `rounded-xs` around a 16px icon (about a 20px target).
   Change it to the dialog's `size-11 rounded-full` close. Ref: Atoms (32pt round close).
5. **Destructive copy (S).**
   - Delete passenger: title as a question naming the object ("Delete TAN AH KOW?"), body "This can't be undone." The
     red button says the action ("Delete passenger").
   - Ref: Canva, Atoms.
6. **Tall dialogs dock to the bottom on phones (M, owner call).**
   - Applies when the content is at least 70% of the viewport (cancel, passenger form).
   - `max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-safe`, plus a 36×5 grabber.
   - Same content, same order. Only the dialog's anchor moves, into thumb reach.
   - Ref: Atoms, Airbnb. **This moves where the dialog sits, so it needs the owner's OK** (BB centres it).

**(d) Do not change:** BB's two-step cancel ("Wait! Before you cancel…" with the three tips and the Pro Tip), the
stacked phone buttons with "Keep my booking" on top, or the sticky dialog footer.

---

## 8. Toasts

`src/components/ui/sonner.tsx`, `src/components/shell/providers.tsx`

**(a) References**

| Ref                                                                                  | Why it is the reference                                                                                     |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| [Instagram (iOS)](https://mobbin.com/screens/8f1de0a4-f768-44c3-9323-af3f0711e904)   | Phone toast about 44pt, 16pt side insets, **8pt above the tab bar**, in thumb reach, trailing "Undo".       |
| [Dimensional (iOS)](https://mobbin.com/screens/70057d66-c089-432f-960a-169a0038b45c) | Error toast with a recovery action ("Retry", 36pt) and a mascot-style face icon. It suits our worried seal. |
| [Klaviyo (web)](https://mobbin.com/screens/edd5d1e3-a036-4831-afd6-0f31beff2e9b)     | Desktop: top-centre, about 44px, leading check, short past-tense message, **trailing** X.                   |

**(b) Screens**

| Ours (desktop)                                                    | Ours (phone)                                                    | BB                                |
| ----------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------- |
| <img src="../screens/mobbin-audit/toast-desktop.png" width="420"> | <img src="../screens/mobbin-audit/toast-phone.png" width="200"> | No toast in the BB reference set. |

**(c) Changes (ranked)**

1. **Phones: bottom, above the tab bar (S).**
   - `<Toaster position="top-center">` covers the logo and header on phones (see `toast-phone.png`).
   - Use `position="top-center"` on desktop and `bottom-center` below `md`, via sonner's `mobileOffset={{ bottom:
'calc(var(--tabbar-h) + 8px)' }}`, or a `useMediaQuery` swap.
   - Ref: Instagram (phone), Klaviyo (desktop).
2. **Close target (S).**
   - `closeButton` renders sonner's 20px × on the toast's top-left corner. It is hard to hit and sits on the wrong side.
   - Use `toastOptions.classNames.closeButton` to place it trailing, `size-8` (32px, inside a 44px toast), or drop
     `closeButton` and rely on swipe plus auto-dismiss.
   - Ref: Klaviyo (trailing X).
3. **Brand look (S).**
   - Drop `richColors` (mint and rose fills).
   - Toast: `bg-card text-foreground border-2 border-ink shadow-pop-sm rounded-[0.875rem] min-h-11 px-4 text-[15px]
font-semibold`. The icon carries the tone (`text-success`, `text-destructive`).
   - Ref: Klaviyo (solid, icon plus short message), our sticker system.
4. **Errors offer Retry where it is safe (M).**
   - `toast.error(msg, { action: { label: t('retry'), onClick } })` for idempotent calls: costs toggle, partner
     tag/untag, invoice save, milestones.
   - Errors stay 8s; success 3s.
   - Ref: Dimensional.

**(d) Do not change:** what gets a toast today (admin saves). Customer flows keep showing outcomes on the page (BB).

---

## 9. Empty, loading and error states

`src/components/data/empty-state.tsx`, `src/components/problem-state.tsx`, `src/components/ui/skeleton.tsx`, new
`src/components/data/row-skeleton.tsx`, `src/app/**/loading.tsx`

**(a) References**

| Ref                                                                                             | Why it is the reference                                                                                                              |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Airbnb Trips empty (iOS)](https://mobbin.com/screens/b308bcbd-b29f-4a6f-bcaa-06f7d3b72121)     | Illustration, then a 22pt title, a **15pt body** (up to 3 lines, about 300pt wide), then a fitted brand CTA.                         |
| [talabat skeleton (iOS)](https://mobbin.com/screens/c2ce6bf5-3ae0-4250-9ce4-9a3f9e2eb369)       | The skeleton copies the real row (circle plus two bars, same 56pt rows and dividers) in a **brand-tinted** colour, so nothing jumps. |
| [Snowflake inline error (web)](https://mobbin.com/screens/936ca155-0804-4431-978b-ecc2e053294c) | The error stays inside the content area and keeps the app frame. Primary action plus an outlined "Retry" with an icon.               |

**(b) Screens**

| Ours (phone, empty search)                                      | Ours (phone, booking not found)                                 | Ours (desktop, 404)                                                   | BB (phone, empty / loading)                                                                                                             |
| --------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/empty-phone.png" width="200"> | <img src="../screens/mobbin-audit/error-phone.png" width="200"> | <img src="../screens/mobbin-audit/not-found-desktop.png" width="420"> | <img src="../screens/mobbin-audit/bb/empty-phone.png" width="200"> <img src="../screens/mobbin-audit/bb/loading-phone.png" width="200"> |

**(c) Changes (ranked)**

1. **Skeletons match rows (M).**
   - List `loading.tsx` files (schedules, passengers, bookings, users, costs, fees, invoices) draw `h-24 rounded-2xl`
     blocks with `bg-accent animate-pulse`. Then a 2px-ink `RowList` frame pops in.
   - New `RowSkeleton({ rows, cols })` renders inside the **same** `RowList` frame:
     - lead: `size-12 rounded-xl`
     - title bar: `h-3 w-32`
     - sub bar: `h-2.5 w-48`
     - value bar: `h-3 w-16`, `rounded-full`
   - Colour `bg-secondary`. Pulse via the existing motion tokens, off under reduced motion.
   - Ref: talabat, Mercury iOS loading.
2. **Empty states always have a body (S).**
   - "No passengers found" has no body and no way out of the search. Add a body ("Nothing matches 'zzzzzz'.") and, when
     a search or filter is on, a secondary `Button variant="outline"` "Clear search" next to the main CTA.
   - Body `text-[15px] max-w-[19rem]`.
   - Ref: Airbnb.
3. **ProblemState: retry plus a way out (S).**
   - Today it is one navy "Retry". Add `variant="outline"` "Back to trips" (or the page's parent), keep Retry as the
     primary, and make the title `font-display`.
   - Ref: Snowflake.

**(d) Do not change:**

- BB's one big centred mascot per full-page state (sleepy for empty, worried for errors, `SealLoader` for "we are
  snatching").
- The error-portal pages.

---

## 10. List rows

`src/features/trips/booking-row.tsx`, `src/features/money/transactions-view.tsx`, `src/features/money/ui.tsx`

**(a) References**

| Ref                                                                                             | Why it is the reference                                                                                                        |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [Revolut transactions (iOS)](https://mobbin.com/screens/d0e343a8-5e97-4b70-b94a-64ea9109e7b8)   | The wallet-row benchmark. Right-aligned signed amount, failed amount struck through, the reason in plain words in the subline. |
| [ClassPass reservations (iOS)](https://mobbin.com/screens/3aa7e761-4210-45bb-991c-9c899877e8ac) | Booking **rows** with a leading date column (date over time), 16pt title, 13pt muted subline. The whole row is tappable.       |
| [Instagram settings (iOS)](https://mobbin.com/screens/ca2cecfd-848c-406d-a7e5-e8128e02bb82)     | 44pt rows that show the current value before you tap in.                                                                       |

**(b) Screens**

| Ours (desktop, transactions)                                          | Ours (phone, bookings)                                                       | BB (desktop, transactions)                                               |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| <img src="../screens/mobbin-audit/list-rows-desktop.png" width="420"> | <img src="../screens/mobbin-audit/list-rows-bookings-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/list-rows-desktop.png" width="420"> |

**(c) Changes (ranked)**

1. **Signed, toned amounts (S).**
   - Transactions show `$50.00` for both a deposit and a booking.
   - Credits become `+$50.00 text-success`. Debits become `−$12.00` with a true minus (U+2212) in ink. Keep `tabular`
     and right alignment.
   - Ref: Revolut.
2. **Plain words, not enums (S).**
   - From/To show `Usable`, `BookingReserve`, `Card`. Map them to i18n labels ("Wallet", "Held for booking", "Card") in
     `money/mappers.ts` plus all 3 locales.
   - Ref: Revolut (the reason in plain words). BB shows raw enums too, so this is copy, not structure.
3. **Whole booking row is tappable (S).**
   - Keep BB's "View Details" button. Also add a stretched link (`after:absolute after:inset-0` on the time link) and
     `active:bg-secondary/70` pressed feedback on the row.
   - The Cancel and Terminate buttons sit above it (`relative z-10`).
   - Ref: ClassPass.
4. **"View Details" is quieter (S).**
   - On phones every row ends in a full-width tan `secondary` button. With up to 25 rows, that is 25 equal-weight
     bars.
   - Use `variant="ghost"` with a trailing chevron, `h-11`, and keep full width.
   - Ref: Instagram settings (the chevron is the affordance).

**(d) Do not change:**

- Rows, not cards.
- BB's per-row buttons (Cancel · View Details).
- The date stub at the left of each booking.
- The transactions table columns.
- No Revolut-style day grouping: it would change BB's flat list.

---

## 11. Booking detail

`src/features/trips/{booking-detail,trip-bits,queue-position}.tsx`, new `src/components/ui/copy-button.tsx`

**(a) References**

| Ref                                                                                            | Why it is the reference                                                                                                    |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [Klook train e-ticket (iOS)](https://mobbin.com/screens/9ad73ef5-699b-443f-b4e4-da7126803d7e)  | Status is **one tinted band** inside the ticket ("Booking confirmed" / "Refund processing"). The code box has a copy icon. |
| [Trainline booking (iOS)](https://mobbin.com/screens/eb771e25-4e4d-460c-ac7d-ab12b6e73d43)     | A train booking with a "Booking reference" strip and copy icon, route as the headline, and actions as tiles.               |
| [Mercury copy feedback (iOS)](https://mobbin.com/screens/eb30bd81-90d9-450f-ba59-959ecf0f6e52) | After a copy, a "Copied ✓" pill confirms it.                                                                               |
| [Fly Delta pass (iOS)](https://mobbin.com/screens/a4347970-d0e1-4a7a-93ea-28361d6ea5e4)        | A live-status banner with a spinner while it refreshes.                                                                    |

**(b) Screens**

| Ours (desktop)                                                             | Ours (phone)                                                             | BB (phone)                                                                  |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/booking-detail-desktop.png" width="420"> | <img src="../screens/mobbin-audit/booking-detail-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/booking-detail-phone.png" width="200"> |

**(c) Changes (ranked)**

1. **One status plus one sentence (M).**
   - A Pending priority booking shows 4 pills in 2 right-aligned rows on a phone: Pending, Waiting · not charged yet,
     Priority, Waiting for KTMB release.
   - Keep **one** `StatusBadge` (Pending) plus the Priority bolt as a 24px icon chip.
   - Move the rest into one tinted line under the route: `bg-info-soft rounded-xl px-3 py-2 text-sm`, "Waiting for KTMB
     to release seats · not charged yet".
   - Same data, fewer shapes. Apply the same rule in `booking-row.tsx`.
   - Ref: Klook (one status band), Stripe (one badge per row).
2. **Copy ticket and booking numbers (S).**
   - `ticketNo` and `bookingNo` are `font-mono` text only.
   - New `<CopyButton value label>`: `size-11` ghost icon. It swaps `Copy` for `Check` for 1.5s and announces "Copied"
     via `aria-live`.
   - Reuse it on profile User ID (§14) and admin user IDs.
   - Ref: Klook, Trainline, Mercury.
3. **Queue refresh shows it is working (S).**
   - The ↻ on the queue card has no in-progress state. Spin the icon while fetching, and add a `text-xs` "Updated 12s
     ago" (`useFormat` relative).
   - Ref: Fly Delta.

**(d) Do not change:**

- The ticket object: navy header band, WDL ---- JBS codes, notch perforation.
- BB's section order: status, progress, actions, passenger.
- The full-width Cancel.

---

## 12. Checkout

`src/features/purchase/{checkout,confirm-dialog}.tsx`, new `src/features/purchase/price-summary-sheet.tsx`

**(a) References**

| Ref                                                                                           | Why it is the reference                                                                                                            |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [Klook price sheet (iOS)](https://mobbin.com/screens/5ba62796-f1d4-4632-b84e-94de05b2f3e9)    | Sticky bar: price plus "See details ⌄", which opens the price summary **as a sheet in place**. CTA about 52px above the safe area. |
| [Turo checkout (iOS)](https://mobbin.com/screens/bcee78d6-b1a5-4236-a4ac-2aba4c4c67ba)        | Total bold over a 12px caption. Savings banner with a tag icon and **bold amount**. The payment row has an inline "Update".        |
| [Tripadvisor checkout (web)](https://mobbin.com/screens/7dc7ba8b-894b-4eec-ad16-104fa7389f53) | Valid fields show a green check inside the input. Total in a tinted footer band.                                                   |

**(b) Screens**

| Ours (desktop)                                                       | Ours (phone, full page)                                            | BB (phone)                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/checkout-desktop.png" width="420"> | <img src="../screens/mobbin-audit/checkout-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/checkout-phone.png" width="200"> |

Phone sticky bar as the customer sees it: <img src="../screens/mobbin-audit/checkout-bar-phone.png" width="200">

**(c) Changes (ranked)**

1. **The sticky total opens the price summary (M).**
   - On phones the Price summary sits below passenger details and the priority toggle, about 3 screens down.
   - Make the sticky bar's total a button: "$10.80 · See details ⌃". It opens a bottom `Drawer` with the same
     `PriceSummary` component (no duplicate maths).
   - Ref: Klook.
2. **Savings line (S).**
   - "You save $1.20" in a mint box becomes a `Tag` icon plus **bold amount**: `font-bold tabular`.
   - Ref: Turo.
3. **Total hierarchy (S).**
   - "Booking Cost $10.80" is 16px semibold, the same as the line items.
   - Total row: `font-display text-2xl font-extrabold tabular`. Line items: `text-sm text-muted-foreground`, with
     values `text-[15px] text-foreground`.
   - Ref: Turo, Kiwi (in DESIGN-REFS).
4. **Card row has an inline change (S).**
   - "Visa •••• 4242 · Expires 12/31" plus a separate "Change card" button underneath becomes one row: brand mark,
     number, expiry, then a trailing `Button variant="ghost" size="sm"` "Change".
   - Ref: Turo ("Update" inside the payment row).
5. **Valid passport fields show a check (S).**
   - When `schema.ts` passes for name and passport number, show a trailing `CircleCheck text-success size-4` inside the
     input.
   - Ref: Tripadvisor.

**(d) Do not change:**

- The one-page checkout followed by the confirm dialog: no step indicator.
- Two columns on desktop (form left, summary and pay right).
- The sticky phone bar's content (caption, total, CTA).

---

## 13. Payment methods / saved card

`src/features/cards/{card-view,card-entry-panel,display}.tsx`, new `src/features/cards/card-brand.tsx` with
`public/brand/cards/{visa,mastercard,amex,unionpay}.svg`, and `checkout.tsx` (Card/Wallet chips)

**(a) References**

| Ref                                                                                           | Why it is the reference                                                                                                       |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [Gojek payment picker (iOS)](https://mobbin.com/screens/c8fed256-519e-43de-b619-b6549ee994d4) | The only ref with **wallet balance and saved card in one picker**. The low-balance state swaps the radio for a "Top up" pill. |
| [Airbnb method sheet (iOS)](https://mobbin.com/screens/9c590bc9-f067-4b7b-bfbf-ab6af8086e36)  | Cleanest radio states. Selected is a thick ink ring with a dot, unselected a thin grey ring, both 24px. Rows 56–60px.         |
| [Shopify saved card (web)](https://mobbin.com/screens/49151bd3-fb17-4398-ada8-388e4ab238fe)   | Brand badge about 32×20, "Visa •••• 9397" with muted bullets, a small tinted "Primary" chip.                                  |

**(b) Screens**

| Ours (desktop, /payment-methods)                                            | Ours (phone, checkout chips)                                       | BB (phone, wallet top-up: closest; BB had no saved card)                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/payment-methods-desktop.png" width="420"> | <img src="../screens/mobbin-audit/checkout-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/payment-methods-phone.png" width="200"> |

**(c) Changes (ranked)**

1. **Card / Wallet chips become radio chips with a detail line (M).**
   - Today: two 44px pills, "Card" and "Wallet", with the selected one coral-filled. You cannot see what each means
     without reading the panel below.
   - Each chip gets a 20px radio (`border-2 border-ink`, plus a `size-2.5 bg-ink` dot when checked) and a second
     `text-xs text-muted-foreground` line: "Visa •• 4242" or "$48.50 balance".
   - When the wallet is short, the detail line turns `text-destructive` ("Short by $2.30").
   - Still a chip row, still `role="radio"`.
   - Ref: Airbnb (radio states), Gojek (balance plus low-balance line).
2. **Real brand marks (S).**
   - A generic `CreditCard` icon plus the word "Visa" becomes a 32×20 `CardBrand` SVG (Visa, Mastercard, Amex, UnionPay;
     fallback to the icon).
   - Use it on /payment-methods, the checkout card row and the admin user payments.
   - Ref: Shopify, Gojek.
3. **Masked number (S).**
   - "●●●● 4242" in display weight (the four big black dots dominate) becomes
     `<span class="text-muted-foreground tracking-widest">••••</span> 4242`. Keep last4 in `font-display`.
   - Ref: Shopify.
4. **"Remove card" is destructive (S).**
   - Today it is an ink ghost button. Make it `text-destructive hover:bg-danger-soft`, and confirm with the §7 pattern
     ("Remove Visa •••• 4242?").
   - Ref: Canva.
5. **Expiring soon (S).** When `cardExpiresBeforeTrip` or expiry is within 30 days, add an amber subline under the
   number ("Expires 12/26: replace it before your trip"). Ref: Klook profile (orange subline on the row).

**(d) Do not change:**

- One card on file (no multi-card list).
- Airwallex's hosted entry.
- The "We charge this card only when…" explainer.
- The Active chip.

---

## 14. Profile / settings

`src/features/account/profile/profile-view.tsx`

**(a) References**

| Ref                                                                                         | Why it is the reference                                                                                            |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [Trainline settings (iOS)](https://mobbin.com/screens/00e20f30-9c1a-41bd-8c93-da833d4630b9) | Rail-app settings. Bold section headers, 52px rows with a 20px icon, 16px label, chevron, dividers after the icon. |
| [Klook account (iOS)](https://mobbin.com/screens/a63387d8-57a9-4079-a331-2902f74b3437)      | Account header (56px avatar, name, "Update info ›"). A problem shows as an orange subline on the row.              |
| [Revolut profile (iOS)](https://mobbin.com/screens/e97489fe-6197-4a96-8267-818466b64ecc)    | Inline status sublines. "Log out" is the last row, not red. Version in a 12px footer.                              |

**(b) Screens**

| Ours (desktop)                                                      | Ours (phone)                                                      | BB (phone)                                                           |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/profile-desktop.png" width="420"> | <img src="../screens/mobbin-audit/profile-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/profile-phone.png" width="200"> |

**(c) Changes (ranked)**

1. **Helper text only where it helps (S).**
   - All 4 account rows carry a grey helper ("This value cannot be changed", "This is associated with your login
     method", …), which doubles the height.
   - Keep the helper only where the user might act ("Name: changing it is not supported yet"). Move the others to a
     `title` or tooltip.
   - Ref: Instagram settings, Trainline (label and value only).
2. **Copy User ID (S).** Use the §11 `CopyButton` (44px target plus "Copied ✓"). Today it is a bare 24px icon. Ref:
   Mercury.
3. **Initials (S).** The avatar shows "MO" for "Mock Traveller". Use first plus last initial ("MT"). Ref: Klook
   header.

**(d) Do not change:**

- BB's profile sections (Notifications, Account details).
- The navy profile header block.
- Preferences stay in the account menu. Adding a profile "Preferences" group is a structure change; ask the owner
  first.

---

## 15. Admin tables

`src/components/data/{data-table,row-list,page-header}.tsx`, `src/features/trips/pagination.tsx`,
`src/features/insights/{controls,pnl/pnl-view}.tsx`, `src/features/admin-ops/**`

**(a) References**

| Ref                                                                                           | Why it is the reference                                                                                                               |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| [Stripe transactions (web)](https://mobbin.com/screens/f706524f-2964-47a5-ba06-4fdf75779e0f)  | The benchmark. Right-aligned amounts, monospace IDs, about 40px rows, no zebra, **"1–13 of 13 results ‹ ›" inside the table footer**. |
| [Mercury transactions (web)](https://mobbin.com/screens/868560a8-9acb-41d7-9708-82730b1257ad) | Number rules. Green credits, true "−" for debits, struck failed amounts. A summary strip (net, in, out) above the table.              |
| [Mercury date filter (web)](https://mobbin.com/screens/69d1d009-f44b-474b-af5f-2e272bd79295)  | Active filters as removable chips ("Money out ×") with "Reset".                                                                       |

**(b) Screens**

| Ours (desktop, users)                                                   | Ours (desktop, P&L)                                                   | Ours (phone, costs)                                                   | BB (desktop, users)                                                         |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| <img src="../screens/mobbin-audit/admin-users-desktop.png" width="420"> | <img src="../screens/mobbin-audit/admin-pnl-desktop.png" width="420"> | <img src="../screens/mobbin-audit/admin-costs-phone.png" width="200"> | <img src="../screens/mobbin-audit/bb/admin-tables-desktop.png" width="420"> |

**(c) Changes (ranked)**

1. **Count and pagination live in the table footer (S).**
   - "8 users" floats above the table, and `Pagination` sits below it, outside the frame.
   - Add a `footer` slot to `DataTable` and `RowList`: `border-t-2 border-ink bg-secondary px-5 py-2.5 text-sm`, with
     "1–8 of 8" on the left and ‹ › (`size-11`) on the right.
   - Ref: Stripe.
2. **Sticky header (S).** `thead` gets `sticky top-16 z-10`, under the 64px app header. Same for `RowHead`, so long
   lists (bookings, users, transactions) keep their column names. Ref: Stripe.
3. **Money columns (S).**
   - P&L already tones gains and losses, but prints a hyphen ("-$1.00", "-$50.00"). Wallets, fees and partner
     invoices are untoned.
   - Everywhere: right-aligned `tabular`, true minus (U+2212), losses `text-destructive`, gains `text-success`.
   - One `<Money value signed>` component in new `src/components/data/money.tsx`.
   - Ref: Mercury.
4. **Date range triggers never truncate (S).**
   - On /pnl at 1440px, "30 November 20…" is cut off.
   - Give the From/To triggers in `insights/controls.tsx` `min-w-[13.5rem]`, or switch to the short format ("30 Nov
     2026") below `xl`.
   - Ref: Mercury date filter (From/To always readable).
5. **Row hover (S).** Rows with `rowHref`: `hover:bg-secondary/60`, and the trailing chevron moves
   `group-hover:translate-x-0.5`. Today only the coral focus bar shows on keyboard focus. Ref: Stripe, Mercury.
6. **Active filters as chips (M).**
   - Insights controls (date range, partner) show applied filters as `StatusBadge`-sized removable chips plus a "Reset"
     link above the table.
   - Ref: Mercury date filter.

**(d) Do not change:**

- The ink-edged frame (2px plus `shadow-pop`).
- Uppercase 11px header labels.
- Phone fallback as stacked label/value rows.
- The three separate search boxes on /users (BB).
- BB's admin page set and order.

---

## Bugs seen while shooting (no reference needed)

- `/bookings` with one result shows "Page 1 of 1 · **1 results**". `bookings.list.totalResults` (`src/lib/i18n/locales/*.json`) needs ICU plural
  (`{count, plural, one {# result} other {# results}}`) in en/ms/zh.
- A one-page result still renders the ‹ › pager. Hide `Pagination` when `pages <= 1`.

## Token changes

All of these go in `src/app/globals.css` in **PR 1** (the other PRs only consume them):

| Token              | Value                                                             | Used by                                            |
| ------------------ | ----------------------------------------------------------------- | -------------------------------------------------- |
| `--tabbar-h`       | `calc(3.75rem + env(safe-area-inset-bottom))`                     | bottom nav, toaster `mobileOffset`, `main` padding |
| `--tap`            | `2.75rem` (44px) + `@utility tap` = `min-h-(--tap) min-w-(--tap)` | phone targets (buttons `sm`, icon buttons, copy)   |
| `--field-h`        | `3rem` phone / `2.75rem` md+                                      | `Input`, `SelectTrigger`, `DatePicker` trigger     |
| `--shadow-field`   | `0 2px 0 0 var(--input)`                                          | all field faces                                    |
| `--overlay`        | `color-mix(in oklab, var(--ink) 55%, transparent)`                | dialog / sheet / drawer overlay                    |
| `--radius-surface` | `1.25rem` (the value `surface` already hard-codes)                | `surface`, dialogs, row frames                     |

No colour changes. Palettes (`palettes.css`) are untouched.

---

## Proposed implementation PRs (parallel-safe file ownership)

Each file has exactly one owner PR. **PR 1 lands first**, because it owns `globals.css` and the primitives the others
call. PRs 2–4 can then run in parallel. Each PR adds i18n keys only in its own namespace (`ui.*`; `shell.*` and
`system.*`; feature `messages/*.json`; admin feature messages), so locale files merge cleanly.

### PR 1: primitives (`feat: polish ui primitives`)

| Files                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/globals.css` (all [tokens](#token-changes))                                                                                                 |
| `src/components/ui/{button,input,select,checkbox,label,toggle,toggle-group,tabs,badge,date-picker}.tsx`                                              |
| `src/components/data/status-badge.tsx`                                                                                                               |
| new `src/components/ui/{field-error,copy-button}.tsx`                                                                                                |
| `src/lib/i18n/locales/{en,ms,zh}.json` (`ui.*` keys: copied, clear)                                                                                  |
| tests: `tests/e2e/date-picker.spec.ts` (44px cells on mobile, today dot, struck past day), unit tests for `CopyButton` and the button `loading` prop |
| `docs/DESIGN-REFS.md` (new refs table)                                                                                                               |

Families: 1, 2 (primitive parts), 3, 5, 6.

### PR 2: navigation and feedback (`feat: polish navigation, dialogs, toasts and states`)

| Files                                                                                             |
| ------------------------------------------------------------------------------------------------- |
| `src/components/shell/{site-header,bottom-nav,nav-link-item,account-menu,nav-icon,providers}.tsx` |
| `src/components/ui/{dialog,sheet,drawer,sonner,skeleton}.tsx`                                     |
| `src/components/data/empty-state.tsx`, new `src/components/data/row-skeleton.tsx`                 |
| `src/components/problem-state.tsx`                                                                |
| `src/app/**/loading.tsx`                                                                          |
| `src/app/{error,not-found}.tsx`                                                                   |
| tests: toast position on mobile/desktop, single account entry on phones, sheet close size         |

Families: 4, 7, 8, 9.

### PR 3: customer flows (`feat: polish booking, checkout and payment details`)

| Files                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/trips/{booking-detail,booking-row,trip-bits,queue-position,cancel-dialog,delete-passenger-dialog,passenger-form-dialog,list-filters}.tsx` + `trips/messages/*` |
| `src/features/purchase/{checkout,confirm-dialog}.tsx`, new `purchase/price-summary-sheet.tsx` + messages                                                                     |
| `src/features/cards/{card-view,card-entry-panel,display}.tsx`, new `cards/card-brand.tsx`, `public/brand/cards/*.svg`                                                        |
| `src/features/money/{transactions-view,ui,mappers,deposit-view,create-withdrawal,wallet-view}.tsx` + messages                                                                |
| `src/features/account/profile/profile-view.tsx`                                                                                                                              |
| `src/features/schedules/schedules-view.tsx` (pill-row scroll mask only)                                                                                                      |
| tests: `trips.spec.ts`, `card-checkout.spec.ts`, `money.spec.ts`, `account.spec.ts` updates                                                                                  |

Families: 2 (form usage), 10, 11, 12, 13, 14.

### PR 4: admin (`feat: polish admin tables`)

| Files                                                                                            |
| ------------------------------------------------------------------------------------------------ |
| `src/components/data/{data-table,row-list,page-header}.tsx`, new `src/components/data/money.tsx` |
| `src/features/trips/pagination.tsx` (+ the plural fix)                                           |
| `src/features/admin-ops/**`                                                                      |
| `src/features/insights/**`                                                                       |
| tests: `admin-ops.spec.ts`, `insights.spec.ts`, `row-lists.spec.ts`                              |

Family: 15, plus the two bugs.

> Shared touchpoints: PR 3 uses `CopyButton` and `FieldError` (from PR 1) and the dialog look (from PR 2). It does not
> edit those files. PR 3's "whole row tappable" is done in `booking-row.tsx`, not `row-list.tsx` (owned by PR 4).
