# Parity audit: argon (SvelteKit) → SnatcherSeal web (Next.js)

Status: audit of 2026-12-13 against `main` at `aae454b` plus the site-integration PR (which ports `src/app/api/v1/error_info/` and fixes bugs #1-#5 below).

- **OLD (reference, read-only):** `/home/kirin/Workspace/atomi/nitroso/argon` — routes in `src/routes` (34 entries: 32 pages + 2 `+server.ts` endpoints).
- **NEW:** this repo — routes in `src/app`, feature code in `src/features`, shared libs in `src/lib`, shell in `src/components/shell`.
- **Contract:** [`ARGON-INVENTORY.md`](./ARGON-INVENTORY.md) (old behaviour) and [`NEXTJS-PLAN.md`](./NEXTJS-PLAN.md) (§5 = deliberate changes).
- **Method:** every route was checked item by item against inventory §1/§2/Appendix B–C; each "present" claim cites a new `file:line`, and each "missing" claim cites a grep that came up empty. Old files were opened where the inventory was ambiguous. Paths in the tables are relative to each repo's root.

## Summary

- **Coverage: 34 / 34.** Every old route and both server endpoints have a new `page.tsx` / `route.ts`. No route is missing.
- **Status by route:** Same 15 · Deliberate change 12 · GAP 7 (`/bookings`, `/wallets/[wallet_id]`, `/withdrawals/[withdrawal_id]`, `/profile`, `/pnl`, `/partners`, `/partners/invoices`). The global shell also has gaps (see §4).
- **BUG-class gaps: 13** — 1 High, 2 Medium, 10 Low. **Fixed in the site-integration PR: #1, #2, #3, #4 and #5 (detail pages). The rest are open (see the status line under each).** See [§4](#4-gaps-that-look-like-bugs-ranked).
- **Role gating is equal or stricter everywhere.**
  - Every admin page calls `requireAdmin`, and both owner pages call `requireAdmin` + `requireOwner` (404 for anyone else, as with argon's `guardAdmin`/`guardOwner`).
  - Old pages without a server guard relied on zinc rejecting the call. New code now forces the viewer's own `userId` on the server for non-admins on `/bookings`, `/passengers`, `/transactions` and `/withdrawals`. It passes the own id to zinc on the detail pages (`/bookings/[id]`, `/wallets/[id]`, `/withdrawals/[id]`, `/transactions/[id]`), and `/users/[user_id]` now has `requireAdmin` (plan §4 C).
  - The one gating regression is client-side: the manual-intervention money buttons on the `/bookings` list (bug #1).
- **Tests:** 25 of 26 old vitest files have a ported equivalent with the same case count. The only one without a port is `owner-guard.test.ts` (see §5).

## Deliberate-change key

These verdicts are **DELIBERATE**, not bugs:

- Logto replaces Descope (sign-in, re-auth, logout, `/sign-in?returnTo=`).
- SnatcherSeal rebrand (`src/lib/brand.ts`; BunnyBooker reviews and claims are gated off in `features/account/landing/claims.ts`).
- The bearer token stays server-side: server components plus the same-origin **`/api/zinc/[...path]` proxy** instead of browser→zinc calls.
- Lottie dropped; Fathom made opt-in.
- Everything else in NEXTJS-PLAN §5 (purchase param validation, no passport in URLs, server-rendered release notice, zinc outage ≠ /register).
- Plan §4 group notes (`/users/[user_id]` gets `requireAdmin`; `/transactions/[id]` user link is admin-only).
- UI redesign: debounced filters, server-side loads, and inline errors in place of toasts, where the behaviour is kept.

## 1. Route coverage table

Every old route and server endpoint mapped to its new file(s). Gating "new" names the server gate in `page.tsx` (`requireViewer` / `requireAdmin` / `requireOwner`, from `src/lib/auth/viewer.ts`) plus any client checks. Status: **Same** = behaviour preserved · **Deliberate change** = differs on purpose (see key) · **GAP** = at least one BUG-class gap (§4).

| Old route                       | Old files                                                                                                                                                                                      | New page / route file                                     | Main new feature module(s)                                                                                                                                                                              | Gating old                                                                                   | Gating new                                                                                                                                                                    | Status                                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `/`                             | `routes/+page.svelte`                                                                                                                                                                          | `app/page.tsx`                                            | `features/account/landing/*`                                                                                                                                                                            | public; root layout sends signed-in-unregistered (any zinc error) → /register                | public; `getViewer()` unregistered (zinc 404) → /register (`app/page.tsx:52-53`); zinc error → page renders as signed-out                                                     | Deliberate change                                                                                             |
| `/register`                     | `routes/register/+page.svelte`, root `+layout.server.ts`                                                                                                                                       | `app/register/page.tsx`                                   | `features/account/register/{register-form.tsx,actions.ts,username.ts}`                                                                                                                                  | layout: anon → 307 `/`; registered → 307 `/`; fetch fail → form                              | anon/ready → `/` (`app/register/page.tsx:19`); zinc error → error boundary (`:20`, plan §5.2)                                                                                 | Deliberate change                                                                                             |
| `/profile`                      | `routes/profile/+page.svelte`                                                                                                                                                                  | `app/profile/page.tsx`                                    | `features/account/profile/*`                                                                                                                                                                            | logged-in (anon: not-found card, no redirect)                                                | `requireViewer('/profile')` (`app/profile/page.tsx:17`)                                                                                                                       | GAP                                                                                                           |
| `/terms`                        | `routes/terms/+page.svelte`                                                                                                                                                                    | `app/terms/page.tsx`                                      | `features/account/legal/*`                                                                                                                                                                              | public, allow-listed for unregistered                                                        | no gate (`app/terms/page.tsx:11-13`)                                                                                                                                          | Same                                                                                                          |
| `/privacy`                      | `routes/privacy/+page.svelte`                                                                                                                                                                  | `app/privacy/page.tsx`                                    | `features/account/legal/*`                                                                                                                                                                              | public, allow-listed for unregistered                                                        | no gate (`app/privacy/page.tsx:11-13`)                                                                                                                                        | Same                                                                                                          |
| `/policy`                       | `routes/policy/+page.svelte`                                                                                                                                                                   | `app/policy/page.tsx`                                     | `features/account/legal/*`                                                                                                                                                                              | anon ok; signed-in-unregistered → /register                                                  | unregistered → /register (`app/policy/page.tsx:18-19`)                                                                                                                        | Same                                                                                                          |
| `/schedules`                    | `routes/schedules/{+page.ts,+page.svelte,OddsStat.svelte,typing.ts}`                                                                                                                           | `app/schedules/page.tsx`                                  | `features/schedules/*`, `features/pricing/live-refresh.tsx`                                                                                                                                             | logged-in (layout); odds admin-only client check                                             | `requireViewer` (`app/schedules/page.tsx:26`); odds `isAdmin && stats` (`features/schedules/schedules-view.tsx:111`)                                                          | Same                                                                                                          |
| `/bookings/purchase`            | `routes/bookings/purchase/{+page.ts,+page.svelte}`, `Bookings/PurchaseBooking.svelte`                                                                                                          | `app/bookings/purchase/page.tsx`                          | `features/purchase/{load,checkout,confirm-dialog,submit,schema}.ts(x)`, `features/pricing/*`                                                                                                            | logged-in; buys for `?userId` (zinc authorizes)                                              | `requireViewer(self)` (`page.tsx:24`); `?userId` or own id (`page.tsx:34`)                                                                                                    | Deliberate change                                                                                             |
| `/bookings/purchase/success`    | `routes/bookings/purchase/success/+page.svelte`                                                                                                                                                | `app/bookings/purchase/success/page.tsx`                  | `features/purchase/passenger-echo.tsx`                                                                                                                                                                  | logged-in (layout)                                                                           | `requireViewer` (`success/page.tsx:22`)                                                                                                                                       | Deliberate change                                                                                             |
| `GET /api/v1/error_info`        | `routes/api/v1/error_info/+server.ts`, `errors/error_info.ts`                                                                                                                                  | `app/api/v1/error_info/route.ts`                          | `lib/errors/error_info.ts`                                                                                                                                                                              | public                                                                                       | public (no `src/middleware.ts`/`proxy.ts` exists)                                                                                                                             | Same                                                                                                          |
| `GET /api/v1/error_info/[slug]` | `routes/api/v1/error_info/[slug]/{+server.ts,schema.json}`                                                                                                                                     | `app/api/v1/error_info/[slug]/route.ts`                   | `lib/errors/{error_info.ts,schema.json}`                                                                                                                                                                | public                                                                                       | public                                                                                                                                                                        | Same (minification bug fixed)                                                                                 |
| /bookings                       | `src/routes/bookings/{+page.ts,+page.svelte,book_status.ts}`; `Bookings/{BookingRow,CancelBooking,TerminateBooking,QueuePosition,PriorityBadge,ReleaseBadge,ManualInterventionActions}.svelte` | `src/app/bookings/page.tsx` (+`loading.tsx`)              | `trips/{load.ts,list-query.ts,bookings-view.tsx,list-filters.tsx,pagination.tsx,booking-card.tsx,cancel-dialog.tsx,terminate-dialog.tsx,admin-actions.tsx,queue-position.tsx,status.ts}`                | layout login only; `?userId=` from nav, zinc scopes; admin UI via client `isAdmin`           | `requireViewer`; non-admin `userId` forced to own id + redirect (page.tsx:23-24); admin UI via `actor.isAdmin`                                                                | GAP (RMI admin actions shown to non-admins)                                                                   |
| /bookings/[booking_id]          | `src/routes/bookings/[booking_id]/+page.ts,+page.svelte`; `Bookings/{Booking,PrioritizeBooking,KtmbAccountCheck,QueuePosition,CancelBooking,TerminateBooking}.svelte`; `lib/ktmb_check.ts`     | `src/app/bookings/[booking_id]/page.tsx` (+`loading.tsx`) | `trips/{load.ts,booking-detail.tsx,prioritize-dialog.tsx,ktmb-check.tsx,cancel-dialog.tsx,terminate-dialog.tsx,queue-position.tsx}`; `lib/ktmb_check.ts`                                                | login; `userId` scope (undefined for admin) → zinc                                           | `requireViewer`; same `userId` scope (load.ts:81); 404/403 → "not found" empty state ([booking_id]/page.tsx:28)                                                               | Same (plus admin extras)                                                                                      |
| /passengers                     | `src/routes/passengers/{+page.ts,+page.svelte}`; `Passengers/{Create,Update,Delete}Passengers.svelte`                                                                                          | `src/app/passengers/page.tsx` (+`loading.tsx`)            | `trips/{load.ts,passengers-query.ts,passengers-view.tsx,passenger-form-dialog.tsx,delete-passenger-dialog.tsx}`; `features/purchase/schema.ts`                                                          | login; `?userId=` from nav, zinc scopes; admin filter/link client `isAdmin`                  | `requireViewer`; non-admin `userId` forced to own + redirect (passengers/page.tsx:24-25)                                                                                      | Deliberate change (minor)                                                                                     |
| /wallets                        | `routes/wallets/{+page.server.ts,+page.ts,+page.svelte}`                                                                                                                                       | `src/app/wallets/page.tsx`                                | `fm/load.ts` (loadWallets), `fm/wallet-view.tsx` (WalletList), `fm/ui.tsx` (Filters)                                                                                                                    | guardAdmin → 404                                                                             | `requireAdmin('/wallets')` → 404 (page.tsx:7)                                                                                                                                 | Same                                                                                                          |
| /wallets/[wallet_id]            | `routes/wallets/[wallet_id]/*`, `Wallets/{Wallet,AdminIn,AdminOut,Promo}.svelte`, `transfer.ts`                                                                                                | `src/app/wallets/[wallet_id]/page.tsx`                    | `fm/wallet-view.tsx` (WalletView, Transfer), `fm/schema.ts`, `fm/ui.tsx` (Balance)                                                                                                                      | none server; non-admin passes own `userId`, zinc rejects                                     | `requireViewer` + own `userId` for non-admin (page.tsx:11); admin footer client `admin` prop                                                                                  | GAP (returnTo)                                                                                                |
| /wallets/deposit                | `routes/wallets/deposit/+page.svelte`, `DepositAmountSheet.svelte`, `lib/api/fee.ts`                                                                                                           | `src/app/wallets/deposit/page.tsx`                        | `fm/deposit-view.tsx`, `fm/schema.ts` (topUpSchema), `fm/fee.ts`, `fm/load.ts` (loadFees)                                                                                                               | logged-in                                                                                    | `requireViewer`                                                                                                                                                               | Deliberate change                                                                                             |
| /wallets/deposit/success        | `routes/wallets/deposit/success/+page.svelte`                                                                                                                                                  | `src/app/wallets/deposit/success/page.tsx`                | `fm/deposit-view.tsx` (DepositResult)                                                                                                                                                                   | logged-in                                                                                    | `requireViewer`                                                                                                                                                               | Deliberate change (Lottie→icon)                                                                               |
| /wallets/deposit/cancel         | `…/cancel/+page.svelte`                                                                                                                                                                        | `src/app/wallets/deposit/cancel/page.tsx`                 | `fm/deposit-view.tsx` (DepositResult)                                                                                                                                                                   | logged-in                                                                                    | `requireViewer`                                                                                                                                                               | Deliberate change (Lottie→icon)                                                                               |
| /wallets/deposit/failed         | `…/failed/+page.svelte`                                                                                                                                                                        | `src/app/wallets/deposit/failed/page.tsx`                 | `fm/deposit-view.tsx` (DepositResult)                                                                                                                                                                   | logged-in                                                                                    | `requireViewer`                                                                                                                                                               | Deliberate change (Lottie→icon)                                                                               |
| /withdrawals                    | `routes/withdrawals/{+page.ts,+page.svelte,withdrawal_status.ts}`, `Withdrawals/*`                                                                                                             | `src/app/withdrawals/page.tsx`                            | `fm/load.ts` (loadWithdrawals), `fm/withdrawals-view.tsx`, `fm/create-withdrawal.tsx`, `fm/withdrawal-actions.tsx`, `fm/withdrawal{,-list,-export}.ts`                                                  | logged-in; `?userId=` from nav; admin/owner client checks; zinc enforces                     | `requireViewer`; non-admin `userId` FORCED server-side (page.tsx:15); admin/owner client props (page.tsx:20-21)                                                               | Same (stricter scoping)                                                                                       |
| /withdrawals/[withdrawal_id]    | `routes/withdrawals/[withdrawal_id]/*`, `Withdrawal.svelte`, `WithdrawalRefunds.svelte`, `ForceComplete/Requeue…`                                                                              | `src/app/withdrawals/[withdrawal_id]/page.tsx`            | `fm/withdrawals-view.tsx` (WithdrawalView), `fm/withdrawal-actions.tsx`                                                                                                                                 | none server; own `userId` for non-admin                                                      | `requireViewer` + own `userId` for non-admin (page.tsx:11)                                                                                                                    | GAP (RMI alert, returnTo)                                                                                     |
| /transactions                   | `routes/transactions/{+page.ts,+page.svelte,transaction_type.ts}`                                                                                                                              | `src/app/transactions/page.tsx`                           | `fm/load.ts` (loadTransactions), `fm/transactions-view.tsx`                                                                                                                                             | logged-in; `?userId=` from nav                                                               | `requireViewer`; non-admin `userId` forced (page.tsx:11)                                                                                                                      | Same (stricter scoping)                                                                                       |
| /transactions/[transaction_id]  | `routes/transactions/[transaction_id]/*`, `entities/Transaction.svelte`                                                                                                                        | `src/app/transactions/[transaction_id]/page.tsx`          | `fm/transactions-view.tsx` (TransactionView)                                                                                                                                                            | none; own `userId` for non-admin                                                             | `requireViewer` + own `userId` (page.tsx:11); user link admin-only                                                                                                            | Deliberate change (plan §4 B note)                                                                            |
| /users                          | `routes/users/{+page.server.ts,+page.ts,+page.svelte}`                                                                                                                                         | `src/app/users/page.tsx`                                  | `AO/users/{load.ts,query.ts,users-view.tsx,wipe.ts}`                                                                                                                                                    | `guardAdmin` 404 (+page.server.ts:7)                                                         | `requireAdmin` (page.tsx:24) → 404                                                                                                                                            | Same (search debounced 300 ms; UI table)                                                                      |
| /users/[user_id]                | `routes/users/[user_id]/{+page.ts,+page.svelte,wipe.ts}`, `Wallets/Wallet.svelte`, `Payments/UserPayments.svelte`                                                                              | `src/app/users/[user_id]/page.tsx`                        | `AO/users/{user-detail.tsx,user-payments.tsx,wipe.ts,ids.ts}`                                                                                                                                           | none server-side; admin cards client `session.roles.includes('admin')`; zinc rejects         | `requireAdmin` (page.tsx:18); 404 problem → `notFound()` (page.tsx:20)                                                                                                        | Deliberate change (plan §4 C note: add requireAdmin; wallet admin actions moved behind link to /wallets/[id]) |
| /discounts                      | `routes/discounts/{+page.server.ts,+page.ts,+page.svelte,status.ts}`, `Discounts/{Create,Update,Delete}Discounts.svelte`, `SlotMatchers.svelte`                                                | `src/app/discounts/page.tsx`                              | `AO/discounts/{load,logic,status,discounts-view,discount-card,discount-form-dialog,delete-dialog}`, `AO/shared/{matchers,slot-matchers,times}`                                                          | `guardAdmin` 404                                                                             | `requireAdmin` (page.tsx:23)                                                                                                                                                  | Same (validation slightly stricter)                                                                           |
| /costs                          | `routes/costs/{+page.server.ts,+page.ts,+page.svelte}`, `Costs/{PolicyDialog,PrioritySection,PriorityTargetEditor}.svelte`, `{lead-time,priority-policies,priority-targets,times}.ts`          | `src/app/costs/page.tsx`                                  | `AO/costs/{load,costs-view,base-cost(-card),policy-dialog,policy-form,priority-section,priority-policies,priority-targets,priority-target-editor}`, `AO/shared/*`                                       | `guardAdmin` 404                                                                             | `requireAdmin` (page.tsx:14)                                                                                                                                                  | Same                                                                                                          |
| /fees                           | `routes/fees/{+page.server.ts,+page.svelte}`, `lib/api/fee.ts`                                                                                                                                 | `src/app/fees/page.tsx`                                   | `AO/fees/{load,fee,add-form,add-dialog,fee-section,withdrawal-settings,announcement-card,fees-view,use-describe}`                                                                                       | `guardAdmin` 404                                                                             | `requireAdmin` (page.tsx:13)                                                                                                                                                  | Deliberate change (reads moved server-side, §5 #1)                                                            |
| /stats                          | `src/routes/stats/{+page.server.ts,+page.svelte,MilestoneManage.svelte,StatTable.svelte,stats.ts,travel-stats.ts}`                                                                             | `src/app/stats/page.tsx`                                  | `src/features/insights/stats/{load.ts,stats-view.tsx,milestones.tsx,query.ts,stats.ts,travel-stats.ts,ui.tsx}`                                                                                          | guardAdmin (404) + admin nav                                                                 | `requireAdmin` (`src/app/stats/page.tsx:6`) + admin nav (`src/components/shell/nav-model.ts:98`)                                                                              | Same                                                                                                          |
| /analysis                       | `src/routes/analysis/{+page.server.ts,+page.svelte,analysis.ts}`, `Costs/KtmbFxSection.svelte`                                                                                                 | `src/app/analysis/page.tsx`                               | `src/features/insights/analysis/{load.ts,use-analysis.ts,analysis-view.tsx,fx-section.tsx,ktmb-fx.ts,withdrawals-table.tsx,analysis.ts}`                                                                | guardAdmin (404) + admin nav                                                                 | `requireAdmin` (`src/app/analysis/page.tsx:6`) + nav `nav-model.ts:99`                                                                                                        | Same                                                                                                          |
| /pnl                            | `src/routes/pnl/{+page.server.ts,+page.svelte,pnl.ts}`, `src/lib/pnl/terminal.ts`, `HistoryGateNote.svelte`                                                                                    | `src/app/pnl/page.tsx`                                    | `src/features/insights/pnl/{load.ts,pnl-view.tsx,pnl.ts,terminal.ts}`, `history-note.tsx`                                                                                                               | guardAdmin (404) + admin nav                                                                 | `requireAdmin` (`src/app/pnl/page.tsx:7`) + nav `nav-model.ts:100`                                                                                                            | GAP (Low, cosmetic)                                                                                           |
| /partners                       | `src/routes/partners/{+page.server.ts,+page.ts,+page.svelte,partners.ts}`                                                                                                                      | `src/app/partners/page.tsx`                               | `src/features/insights/partners/{load.ts,partners-view.tsx,partners.ts}`                                                                                                                                | guardAdmin+guardOwner (404); nav link only when admin AND owner (nested)                     | `requireAdmin` + `requireOwner` (`src/app/partners/page.tsx:9-10`); nav link shown to **any owner**, admin or not (`nav-model.ts:105-110`)                                    | GAP (Low, nav)                                                                                                |
| /partners/invoices              | `src/routes/partners/invoices/{+page.server.ts,+page.svelte,invoices.ts,invoice-api.ts}`                                                                                                       | `src/app/partners/invoices/page.tsx`                      | `src/features/insights/invoices/{load.ts,use-invoices.ts,invoices-view.tsx,invoice-settings.tsx,manual-pricing.tsx,manual-draft.ts,invoice-api.ts,invoices.ts}` + `src/app/api/zinc/[...path]/route.ts` | guardAdmin+guardOwner (404); nav nested in admin; 401 or expired token → `signIn("descope")` | `requireAdmin` + `requireOwner` (`page.tsx:15-16`); nav same issue as /partners; 401 → Logto `/sign-in?returnTo=…` (server: `load.ts:22-24`, client: `use-invoices.ts:55-61`) | GAP (Low, nav) — otherwise Deliberate change                                                                  |

## 2. Per-route behaviour checklist

Legend: `[x]` present (new `file:line`) · `[ ]` missing (grep shown) · `[~]` changed (how). Each group states its path base.

### Group E: Account & public, checkout, schedules, error_info, global shell

Paths: OLD = `/home/kirin/Workspace/atomi/nitroso/argon`, NEW = `/home/kirin/Workspace/atomi/snatcherseal/argon-wt-integration`. New paths below are relative to NEW `src/` unless stated.

#### /

- [x] Public, SSR, no own loader; unregistered signed-in → /register — new: `app/page.tsx:52-53`
- [~] zinc error for a signed-in user: old bounced to /register; new renders landing as signed-out (CTA → /sign-in) — CHANGED per plan §5.2, `app/page.tsx:54`
- [x] CTA branches on session: signed-in → `/schedules`, anon → sign-in — new: `app/page.tsx:63` (anon now goes `/sign-in?returnTo=/schedules`, improvement)
- [~] Hero CTA is now a route/date search form (two-route direction toggle + date, past date snaps to today) → `/schedules?date&direction` — CHANGED (redesign), `features/account/landing/hero-search.tsx:30-38`, `features/schedules/direction-picker.tsx`
- [x] Fathom `Main Page CTA` — new: `hero-search.tsx:43`, `cta-link.tsx:7` (no-op unless Fathom configured, plan §5.8)
- [~] "How it works": old 5 panels, new 3 steps — CHANGED (redesign), `landing-sections.tsx:107-111`
- [~] "Why choose us": moneyBack / 99% success / 24-7 cards OFF until owner confirms — CHANGED (rebrand, owner TODO), `features/account/landing/claims.ts:15-29`, `landing-sections.tsx:146-155`
- [~] Reviews (7 BunnyBooker Carousell reviews, 4.8 rating, marquee) — CHANGED: list empty → section renders nothing, `claims.ts:28`, `landing-sections.tsx:180`
- [x] FAQ general + KTMB accordions incl. hard-coded timetable (18 rows, blank w2j for last 5) — new: `landing-sections.tsx:222-380`, `timetable.ts:8-27` (12:30 AM typo fixed to PM)
- [x] Meta: title/description/keywords/og/twitter, `og:locale` en_SG/zh_CN/ms_MY — new: `app/page.tsx:19-43`
- [~] canonical `bunnybooker.com` → only when `APP_BASE_URL` set; JSON-LD Service only (no SoftwareApplication), brand from `brand.ts` — CHANGED (rebrand), `app/page.tsx:34,65-73`
- [~] theme-color `#FBBF24`, Cabin/Raleway fonts → new tokens, Geist — CHANGED (redesign), `app/layout.tsx:30-38`

#### /register

- [x] anon → `/`; already registered → `/` — new: `app/register/page.tsx:19`
- [~] zinc non-404 error → error page (old: show form) — CHANGED, plan §5.2, `app/register/page.tsx:20`
- [x] Username rules: len 1..256, `^[0-9a-z-]+$`, `^[a-z](-?[a-z0-9]+)*$`, first error shown only after typing — new: `features/account/register/username.ts:11-18`, `register-form.tsx:104-105,145`
- [~] Availability `vUserExistDetail(name,'1')`: old on every keystroke, new debounced 350 ms; submit disabled while checking — CHANGED (improvement), `register-form.tsx:20,62-79`
- [~] Exist-check failure: old full-page `problem`; new inline message; 401 → sign in again — CHANGED, `register-form.tsx:69-70,150-151`
- [x] Terms + Privacy checkboxes required, links `target=_blank` — new: `register-form.tsx:78-79,161-176,233-236`
- [x] Fathom `Sign Up` before create — new: `register-form.tsx:86`
- [~] `vUserCreate('1', …)`: old body `{username}` from browser; new server action, body `syncBody(session, username)` (adds tokens while fresh) — CHANGED (token server-side), `features/account/register/actions.ts:48-58`
- [x] Success → `/` — new: `register-form.tsx:88-90`; error → inline alert (old: `<Page problem>`), 409 marks taken `:96-97`
- [~] Input is `.trim()`-ed on change (old not) — minor CHANGE, `register-form.tsx:128`

#### /profile

- [x] Username, name, email (read-only), user id, avatar — new: `features/account/profile/profile-view.tsx:35-72`
- [x] Booking-email switch: `emailNotifications !== false` default on — new: `email-notifications.ts:2-4`
- [x] Optimistic toggle, revert + `toast.error` on error, `toast.success` with server value, refresh viewer (`router.refresh()` ≈ `invalidateAll`), block double toggles — new: `profile-view.tsx:162-183,198`
- [x] Ticket-bought-email always-sent note — new: `profile-view.tsx:207`
- [x] Roles card only when non-empty — new: `profile-view.tsx:76`
- [ ] Permissions card (`session.permissions`, only when non-empty) — MISSING (grep `-i permission` in `features/account/profile/` and `lib/auth/session.ts`: no hits; `Session` has no permissions field, `lib/auth/session.ts:11-21`)
- [~] Raw access/id JWT cards on lapras — dropped (token never in browser, plan §5.1), `app/profile/page.tsx:11-15`
- [~] Anonymous: old rendered `profile.userNotFound`; new redirects to sign-in — CHANGED, `app/profile/page.tsx:17`

#### /terms

- [x] Static `legal.terms.*` copy, public incl. unregistered — new: `app/terms/page.tsx`, `features/account/legal/legal-page.tsx:14`

#### /privacy

- [x] Static `legal.privacy.*` copy (nested sections), public incl. unregistered — new: `app/privacy/page.tsx:12`

#### /policy

- [x] Static `legal.policy.*`; anon ok; signed-in-unregistered → /register — new: `app/policy/page.tsx:17-20`
- [x] Linked from footer — new: `components/shell/site-footer.tsx:16`

#### /schedules

- [x] Missing/invalid date or direction → redirect `?date=<today SGT>&direction=WToJ`; past date → today — new: `features/schedules/query.ts:29-40`, `app/schedules/page.tsx:23-24` (also rejects garbled dates)
- [x] `vScheduleDetail`, `vTimingDetail`, `vBookingCountsDetail2`; any failure → error state — new: `features/schedules/load.ts:100-107`, `app/schedules/page.tsx:39-41`
- [x] Slots = timetable − `{wToJ|jToW}Excluded`, ≥ now+180 min SGT — new: `load.ts:109-115`, `lib/time/singapore.ts:4`
- [x] `toSlotCount` total/priority/normal, missing → 0 — new: `load.ts:149`
- [x] Release: `detailSchedule`, `directionAwaiting` banner, per-slot `ReleaseBadge` — new: `load.ts:119-123`, `schedules-view.tsx:84`, `slot-card.tsx:78`
- [x] One `vCostSummaryBatchDetail` ≤100 times; `slotPricingFailed` on error or missing time; never falls back to Cost/self — new: `load.ts:127-144`
- [x] Pricing alert with Retry (`router.refresh()` ≈ `invalidateAll`) — new: `schedules-view.tsx:71-82`
- [x] Price popover breakdown; strike-through subtotal when `final < subtotal`; no price → "price unavailable" and NO Buy — new: `slot-card.tsx:85-113`
- [x] Buy link from LOADED date/direction + own user id — new: `schedules-view.tsx:109`, `query.ts:46-48`
- [x] Queue colour <5/<10/else — new: `features/schedules/queue.ts:4-8`; ticketsInQueue + queue split line — `slot-card.tsx:68-75` (copy tweak plan §5.9)
- [x] Time `hourCycle:'h12'`, date `dateStyle:'medium'` — new: `slot-card.tsx:54`, `schedules-view.tsx:52`
- [x] Date control min = today SGT — new: `route-picker.tsx:131`; navigation `router.push(schedulesHref)` — `schedules-view.tsx:45-49`
- [x] Live refresh 30 s, visible only, focus + visibilitychange — new: `features/pricing/live-refresh.tsx:12-33`, `lib/api/cost.ts:7`
- [x] Admin odds: `vMilestoneList` → latest milestone ≤ today else today−30d; `vBookingStatsDetail` once; silent failure; demand uses TOTAL; lead bucket from loaded time — new: `features/schedules/admin-odds.tsx:33-67`, `schedules-view.tsx:111-123`
- [x] Fathom `Select Date To Buy` — new: `slot-card.tsx:106`
- [x] Empty slot list state — new: `schedules-view.tsx:92-96`

#### /bookings/purchase

- [x] departure < now+3h → `/schedules?date&direction=<dir||WToJ>` — new: `features/purchase/load.ts:50`
- [x] time not in timetable → `/schedules`; timetable read failure ignored — new: `load.ts:52-54`
- [~] Missing/garbled date/time/direction → `/schedules` — CHANGED, plan §5.3, `load.ts:47-49`
- [x] `vPassengerDetail` (admin: all, user: own), `vCostSummaryDetail` for the slot, `vBookingPriorityEligibilityDetail` with slot (failure → `{eligible:false,fee:0}`) — new: `load.ts:68-86`
- [~] Release notice: `vScheduleRangeDetail(date,date)` now server-side — CHANGED, plan §5.5, `load.ts:76,87`
- [x] `?userId` = buyer target, default own id (old: null if absent) — new: `app/bookings/purchase/page.tsx:34`
- [x] Zod rules: fullName 1..512 `/^[a-zA-Z @./',\-\`\*]+$/`; gender M|F; passport `/^([a-zA-Z0-9]+)$/`1..20; expiry ≥ travel date + 6 months — new:`features/purchase/schema.ts:17-35`
- [x] Saved-passenger picker fills all fields + marks touched, resets save — new: `checkout.tsx:120-136`
- [x] Errors only after touch — new: `checkout.tsx:99,114-118`
- [~] Old disabled Purchase button until valid; new "Review" always enabled, validates and focuses first error on click — CHANGED (UX), `checkout.tsx:138-152`
- [x] "Save passenger" only when passport not already saved — new: `checkout.tsx:107,349`
- [x] Priority card when `eligible && fee != null`; Free; slotsLeft/slotCap; total = final + fee — new: `checkout.tsx:102-104,359-399`
- [x] Balance gate includes priority fee; insufficient → red text + "Deposit now" `/wallets/deposit` + Fathom `Deposit` — new: `submit.ts:93-95`, `checkout.tsx:105,434-438`
- [x] Price breakdown (base, policy lines, subtotal, discount steps, final) — new: `features/pricing/price-breakdown.tsx` (used via `checkout.tsx`)
- [x] Quote token frozen when confirm opens; re-quote before buy; mismatch → close, warning toast `priceChanged`, refresh — new: `checkout.tsx:151`, `submit.ts:50-56`, `confirm-dialog.tsx:77-80`, `checkout.tsx:479-482`
- [x] Optional `vPassengerCreate(userId,'1.0',…)` then `vBookingPurchaseCreate(userId,'1',{…,expectedCost:quote})`; dd-MM-yyyy expiry — new: `submit.ts:58-81`
- [x] Prioritize `vBookingPrioritizeCreate(id,'1',{userId})`; failure only toasts `failedAfterPurchase` — new: `submit.ts:83-86`, `checkout.tsx:484`
- [x] Error: toast `detail ?? title ?? type`, close dialog, refresh pricing — new: `confirm-dialog.tsx:81-87`
- [x] Fathom `Trigger Buy`, `Buy` — new: `checkout.tsx:139`, `confirm-dialog.tsx:63`
- [x] Live pricing refresh 30 s — new: `app/bookings/purchase/page.tsx:40`
- [~] Success redirect: `/bookings/purchase/success?date&time&direction&userId&booking=<id>`; name/passport via `sessionStorage` — CHANGED, plan §5.4, `checkout.tsx:485-494`

#### /bookings/purchase/success

- [x] Logged-in only — new: `success/page.tsx:22`
- [x] "Purchase another" → `/bookings/purchase?date&time&direction&userId`; "View bookings" → `/bookings?userId` — new: `success/page.tsx:28-35,64-76`
- [x] Balance shown — new: `success/page.tsx:60-62` (now freshly fetched, old could be stale)
- [~] Passenger name/passport from sessionStorage, not URL — CHANGED, plan §5.4, `features/purchase/passenger-echo.tsx:11-35`
- [~] Lottie success → CSS icon — CHANGED, plan §5.7, `success/page.tsx:39-41`

#### GET /api/v1/error_info

- [x] Returns `[...problems.values()].map(x => x.id)` — new: `app/api/v1/error_info/route.ts:5-7`
- [x] Same 6 ids in same order (`email_not_verified, local_exception_error, local_string_error, local_unknown_error, unauthenticated, unauthorized`) — new: `lib/errors/error_info.ts:32-105` vs old `src/errors/error_info.ts:30-97`; locked by `app/api/v1/error_info/error_info.test.ts:7-24`
- [x] Public, unauthenticated — no middleware/proxy file in NEW `src/` (`ls src/*.ts` → none)

#### GET /api/v1/error_info/[slug]

- [x] `{id, version, schema, title}` — new: `[slug]/route.ts:17-30`; titles/versions/statuses identical to old registry
- [x] `schema.json` content identical (`diff <(jq -S . old/schema.json) <(jq -S . new/lib/errors/schema.json)` → no diff); `lib/errors/v1/*.ts` and `problem.ts` byte-identical to old
- [x] Unknown slug → 404 `{message:"Error '<slug>' not found"}` (SvelteKit `error()` JSON shape) — new: `[slug]/route.ts:20-22`
- [x] Minification bug fixed: lookup by explicit `schemaKey` instead of `problem.type.name` — new: `lib/errors/error_info.ts:28-29`, `[slug]/route.ts:23`
- Note: **NEXTJS-PLAN §5 item 6 is stale** ("error_info endpoints … dropped"). The endpoints WERE ported (above). What IS dropped is argon's client-side error-portal `type` URL: old `toDetail()` built `${ep.scheme}://${ep.host}/docs/${landscape}/nitroso/argon/webapp/v1/<id>` (old `src/errors/error_utility.ts:32`); new local problems use `type: 'local'` (`lib/api/problem.ts:32`), and no code in NEW references `error-portal`/`errorPortal` (rg over `src/` → none). Nothing in the new UI links `problem.type` (`problemMessage` only falls back to it as text, `lib/api/problem.ts:62-64`).
- Verified zinc: `/home/kirin/Workspace/atomi/snatcherseal/zinc/App/StartUp/Services/ProblemDetailsService.cs:24-28` sets `Type = "{ep.Scheme}://{ep.Host}/docs/{ap.Landscape}/{ap.Platform}/{ap.Service}/{ap.Module}/{problem.Version}/{problem.Id}"` when `ErrorPortal.Enabled`. Its config only defines `ErrorPortal: {Enabled: true, Scheme: http, Host: localhost:3000}` (`App/Config/settings.yaml:64-67`, same in `infra/api_chart/app/settings.yaml:64-67`); no landscape file (`settings.{pichu,pikachu,raichu,tauros,lapras}.yaml`) overrides it, so zinc's type URLs point at `http://localhost:3000/docs/...`.
- Verified neither argon serves `/docs`: `rg -n '/docs' NEW/src/app` → none; `rg -n '/docs' OLD/src/routes OLD/src/hooks*.ts` → none; no `docs` dir under either `src/app` or `src/routes`. Both only serve `/api/v1/error_info` and `/api/v1/error_info/[slug]` (data feed for the external error portal).

### Group A — /bookings, /bookings/[booking_id], /passengers

Paths below: OLD = `argon/`, NEW = `argon-wt-integration/` (relative to each repo root). Feature code = `src/features/trips/*`.

#### /bookings

- [x] Auth: logged-in — new: `src/app/bookings/page.tsx:20` (`requireViewer`)
- [~] Non-admin scoping — CHANGED (stricter): non-admin `userId` overwritten with own id and redirected; old trusted the URL and relied on zinc. new: `src/app/bookings/page.tsx:23-24`; client keeps it on every nav `bookings-view.tsx:54`
- [x] URL params `userId,date,direction,status,time,sortBy,passengerName,passportNumber,page` — new: `list-query.ts:56-73`
- [~] Param sanitising — CHANGED: malformed `date`/`time`/`direction`/`sortBy` dropped to '' instead of passed to zinc. new: `list-query.ts:64-68`
- [x] page invalid/≤0 → 1 — new: `list-query.ts:51-54`
- [x] `vBookingDetail('1',{UserId,Date,Direction,Status,Time,PassengerName,PassportNumber,SortBy?,Limit:20,Skip})` — new: `list-query.ts:120-133`, `load.ts:47`
- [x] PAGE_SIZE=20, `hasMore = rows === 20` — new: `list-query.ts:5`, `load.ts:57`
- [x] Any filter change resets page 1 — new: `list-query.ts:104-109` (`withFilter`), `bookings-view.tsx:98`
- [x] Direction change clears `time` — new: `list-query.ts:107`
- [~] Empty params omitted from URL (old wrote `status=&time=`) — CHANGED, equivalent to zinc. new: `list-query.ts:80-96`
- [x] Time select only when a direction is chosen; options from `vTimingDetail(dir,'1')`; "any time" first — new: `list-filters.tsx:263-281`; `load.ts:48,59` (now server-side)
- [x] Status filter = 9 statuses incl. RequireManualIntervention — new: `status.ts:5-15`, `list-filters.tsx:123-141` (chips instead of select)
- [x] Sort keys ''/Timing/PassengerName/PassportNumber/BuyTime/FulfilTime — new: `list-query.ts:8-15`, `list-filters.tsx:230-245`
- [x] Admin-only inputs userId/passengerName/passportNumber — new: `list-filters.tsx:162-183`
- [~] Text inputs: no debounce → CHANGED to 300 ms debounce. new: `list-filters.tsx:19,66`
- [x] Admin queue hint `bookings.list.queueHint` — new: `list-filters.tsx:284` (hidden on phones: `hidden sm:block`)
- [x] Total count `vBookingSearchCountDetail` refetched only when signature (not page/sort) changes; stale dropped — new: `list-query.ts:115-117`, `bookings-view.tsx:61-80`
- [x] Count failure → "Page N", Next enabled only if `hasMore` — new: `pagination.tsx:36,100`; `bookings-view.tsx:73`
- [x] Numbered pages 1 … cur±2 … last; ellipsis/indicator opens tap-only 5-col grid dialog (max-h-72) — new: `list-query.ts:151-163`, `pagination.tsx:64-117`
- [x] "Page X of Y · N results", `totalPages=max(1,ceil(total/20))` — new: `pagination.tsx:94-97`, `list-query.ts:165-167`
- [x] Release labels: ONE `vScheduleRangeDetail(from,to)` over min..max Pending dates; `shouldLabelBooking`; failure = no labels — new: `load.ts:28-40,52-53` (server-side now)
- [~] Header wallet balance on page — CHANGED: moved to global shell balance chip. new: `src/components/shell/nav-model.ts:81` (grep `usable` in `features/trips` + `app/bookings` empty)
- [x] Row: route title, date+time, passenger (passport); admin link `/users/{userId}` — new: `booking-card.tsx:53-84`
- [x] PriorityBadge / status badge (tone mapping) / ReleaseBadge — new: `booking-card.tsx:69-71`, `status.ts:27-37`
- [x] QueuePosition for non-admin & queued (Pending|Buying|Recovering) — new: `booking-card.tsx:40,86-90`, `status.ts:44`
- [x] Pending → CancelBooking — new: `booking-card.tsx:94-96`
- [x] Completed & canTerminate → View ticket + Terminate — new: `booking-card.tsx:41,97-109`
- [x] `canTerminate` = now ≤ departure(SGT) − 120 min — new: `status.ts:58-72` (uses server `loadedAt` clock, `booking-card.tsx:41`)
- [x] Admin & Buying → Revert `vBookingRevertCreate(id,'1.0',{force:true})`, toast + refresh — new: `booking-card.tsx:110`, `admin-actions.tsx:48-67`
- [ ] RequireManualIntervention → ManualInterventionActions **admin only** — BUG: rendered for every viewer. new: `booking-card.tsx:111-113` (no `actor.isAdmin`); `admin-actions.tsx:75` has no internal role check (grep `isAdmin` in admin-actions.tsx: none). Old: `ManualInterventionActions.svelte:61` `{#if isAdmin}`
- [x] Manual intervention: Cancel(Refund) `vBookingCancelCreate(id,'1.0',{})`; Revert; Complete dialog PDF + bookingNo + ticketNo (trim>0) → `vBookingCompleteCreate` / `vBookingCompleteNoCollectCreate` — new: `admin-actions.tsx:89-185`
- [x] "View details" → `/bookings/{id}` — new: `booking-card.tsx:114-119`
- [x] CancelBooking 2-step (education 3 cards + pro-tip; "keep waiting" → toast+close; confirm by exact name; Back) → `vBookingCancelCreate(id,'1.0', admin?{}:{userId})`, toast, refresh — new: `cancel-dialog.tsx:30-192`, `types.ts:9-11`, `name-confirm.tsx:26`
- [x] TerminateBooking: fee `vFeeDetail('Termination','1.0')` loaded on open, confirm blocked until fee + name, retry on failure, reset on close; `vBookingTerminateCreate(id,'1.0',scope)` — new: `terminate-dialog.tsx:55-98`; `describeFee` `fee.ts`
- [x] QueuePosition `vBookingQueueDetail(id,'1',{userId|undefined})` on mount, manual refresh, no polling, split math, `position===1` "next", nothing when null, error+refresh — new: `queue-position.tsx:34-80`, `queue.ts:17-31`
- [x] Empty state `bookings.list.empty` (+ new filtered variant with "clear filters") — new: `bookings-view.tsx:102-118`
- [x] Load error → error UI — new: `src/app/bookings/page.tsx:38` (`ProblemState`)

#### /bookings/[booking_id]

- [x] Auth logged-in; `vBookingDetail2(id,'1',{userId})` with `userId` undefined for admin — new: `[booking_id]/page.tsx:20-23`, `load.ts:80-83`
- [~] 404/403 → "not found" empty state with back link (old: generic error/not-found component) — new: `[booking_id]/page.tsx:28-42`
- [x] Summary: route title, date+time, "started {createdAt}", status, PriorityBadge, ReleaseBadge (Pending only, own schedule fetch for that date) — new: `booking-detail.tsx:144-171`, `load.ts:87-91`
- [~] ReleaseBadge schedule fetch is server-side (old client `onMount`) — new: `load.ts:88-91`
- [x] QueuePosition when queued (all roles, like old `Booking.svelte:98`) — new: `booking-detail.tsx:185-189`
- [~] Added status stepper (Pending→Buying→Completed) — UI addition, new: `status.ts:83-100`, `booking-detail.tsx:31-74`
- [x] Actions card for Pending (Prioritize + Cancel) / Completed & ≥2h (Terminate) — new: `booking-detail.tsx:128-131,193-209`
- [~] View ticket lives in ticket card only (old also in actions card) — new: `booking-detail.tsx:255-262`
- [~] Admin Revert (Buying) / ManualInterventionActions (RMI) added to detail actions (old detail had neither; `rg ManualIntervention argon/.../Booking.svelte` empty) — correctly admin-gated: `booking-detail.tsx:203-206`
- [x] PrioritizeBooking: Pending & !priority; `vBookingPriorityEligibilityDetail2(id,'1',scope)` → fallback `vBookingPriorityEligibilityDetail('1')`; hidden unless eligible; "queue full" if `eligible===false && slotsLeft===0`; scope admin `{userId:booking.userId}` else own; `free` copy; `slotsLeft/slotCap`; `vBookingPrioritizeCreate` → toast + refresh — new: `prioritize-dialog.tsx:46-125`
- [x] KtmbAccountCheck admin only, above passenger when Recovering/Duplicate else below — new: `booking-detail.tsx:125,133,211,272`
- [x] KTMB check: GET on mount (404 ⇒ never), POST button, poll 2000 ms while Pending up to 90 s ("no answer"), generation counter, views none/pending/found(claim unclaimed/unknown/self/other→`/bookings/{id}`)/notFound/departed/error, relative age, `recoveryRetries`, `firstRecoveringAt` — new: `ktmb-check.tsx:40-130` + render `ktmb-check.tsx:142-262` (recovery fields 256-262), `lib/ktmb_check.ts:3-4,28-76`
- [x] Passenger card: name, passport, gender badge M/F, passport expiry; admin owner link `/users/{user.id}` with username/email — new: `booking-detail.tsx:214-245`
- [x] Completed → ticket card (ticketNo, bookingNo, View ticket, completedAt) — new: `booking-detail.tsx:247-269`
- [x] Cancelled/Refunded/Terminated/Duplicate → "status on {completedAt}" card — new: `status.ts:51`, `booking-detail.tsx:173-181`
- [x] Cancel/Terminate dialogs identical to list (shared components) — new: `booking-detail.tsx:199,202`

#### /passengers

- [x] Auth logged-in — new: `src/app/passengers/page.tsx:21`
- [~] Non-admin `userId` forced to own id + redirect (old trusted URL; zinc scoped) — new: `passengers/page.tsx:24-25`; client keep `passengers-view.tsx:90`
- [x] URL `search` → `Name`, `userId` → `UserId`; `vPassengerDetail('1',{UserId,Name})` — new: `load.ts:105-106`, `passengers/page.tsx:20`
- [~] Search: `goto` every keystroke (not URL-encoded) → CHANGED to 300 ms debounce, `URLSearchParams` encoding — new: `passengers-view.tsx:62`, `passengers-query.ts:2-8`
- [x] Admin-only userId filter input — new: `passengers-view.tsx:103-110`
- [x] Admin name → `/users/{p.userId}` link — new: `passengers-view.tsx:147-153`
- [x] Card: name, passport, gender badge, Update + Delete — new: `passengers-view.tsx:139-168`
- [x] Create targets `userId==='' ? own : userId` — new: `passengers/page.tsx:35`, `passengers-view.tsx:118`
- [~] Update/Delete scope: old passed the page's `userId` filter (`''` for unfiltered admin); new passes the passenger's owner `p.userId` for admins, own id for users — new: `passengers-view.tsx:131,166-167`
- [x] Create `vPassengerCreate(userId,'1.0',{fullName,gender,passportNumber,passportExpiry:'dd-MM-yyyy'})`; update `vPassengerUpdate(id,'1.0',{...},{userId})`; delete `vPassengerDelete(id,'1.0',{userId})` — new: `passenger-form-dialog.tsx:151-161`, `delete-passenger-dialog.tsx:39`
- [x] Success toast with name + close + refresh; error toast `detail ?? type` — new: `passenger-form-dialog.tsx:163-174`, `delete-passenger-dialog.tsx:43-51` (`problemMessage`)
- [x] Validation: fullName min1 max512 `/^[a-zA-Z @./',\-\`\*]+$/`; passport `/^([a-zA-Z0-9]+)$/`min1 max20; expiry ≥ today+6 months — new:`features/purchase/schema.ts:17-34`, `passenger-form-dialog.tsx:124-126`
- [~] Gender: old create default "M"; new starts empty and requires a pick (`flow.genderRequired`) — new: `passenger-form-dialog.tsx:110,122`
- [~] Form after submit: old blanked values (even on error); new keeps values on error and re-initialises on open — new: `passenger-form-dialog.tsx:135-143,163-167`
- [x] Update dialog pre-fills expiry from `dd-MM-yyyy` — new: `passenger-form-dialog.tsx:108`
- [x] Non-refundable warning alert in create dialog (also shown in edit) — new: `passenger-form-dialog.tsx:204-212`
- [x] Delete: type full name exactly — new: `delete-passenger-dialog.tsx:33,87`
- [x] Empty state + load error state — new: `passengers-view.tsx:113-119`, `passengers/page.tsx:42`
- [x] `transaction_type.ts` unused duplicate — not ported (correct).

### Group B — Money (wallets / deposit / withdrawals / transactions)

Paths: OLD = `argon/…` (`/home/kirin/Workspace/atomi/nitroso/argon`), NEW = `src/…` in `/home/kirin/Workspace/atomi/snatcherseal/argon-wt-integration`. `fm/` = `src/features/money/`.

#### /wallets

- [x] Admin-only 404 — new: `src/app/wallets/page.tsx:7` (`requireAdmin`)
- [x] `vWalletDetail('1',{UserId:search})` — new: `fm/load.ts:12`
- [~] `?search=` input, no debounce — CHANGED: 400 ms debounce via shared Filters (also appends `page=1`), new: `fm/wallet-view.tsx:93`, `fm/ui.tsx:106-118`
- [x] Card: wallet id, user link `/users/{userId}`, usable / bookingReserve / withdrawReserve, detail link `/wallets/{id}` — new: `fm/wallet-view.tsx:100-114`
- [x] Empty / error states — new: `fm/wallet-view.tsx:94-95`, `src/app/wallets/page.tsx:10`

#### /wallets/[wallet_id]

- [x] `vWalletDetail2(id,'1',{userId})`, userId undefined for admin, own id otherwise — new: `src/app/wallets/[wallet_id]/page.tsx:8-12`, `fm/load.ts:16`
- [x] Deposit button → `/wallets/deposit` — new: `fm/ui.tsx:38-40` (Balance actions, rendered by `fm/wallet-view.tsx:127`)
- [x] Usable / bookingReserve / withdrawReserve — new: `fm/ui.tsx:24-33`
- [~] Username + user id — CHANGED: username in header; user id + `/users/` link shown only to admins, new: `fm/wallet-view.tsx:126,142-147`
- [x] Admin footer AdminIn/AdminOut/Promo → `vAdminInflowCreate/OutflowCreate/PromoCreate(userId,'1.0',{amount,desc})` — new: `fm/wallet-view.tsx:56-60,149-151`
- [x] Transfer schema: amount coerce >0 finite; desc min2 max4096 — new: `fm/schema.ts:317-328` (2 tests, `fm/transfer.test.ts`)
- [~] Success toast + `invalidateAll` / error toast `e.detail` — CHANGED: success toast + `router.refresh()` (`fm/wallet-view.tsx:68-70`); error shown inline in dialog instead of toast (`:64-66`)
- [x] Extra (new): links to `/transactions?userId=` and `/withdrawals?userId=` — `fm/wallet-view.tsx:129-140` (server forces own id for non-admin, safe)
- [ ] Sign-in return lands back on this wallet — MISSING: `requireViewer('/wallets')` (page.tsx:6) sends anon users back to the admin-only `/wallets` list → 404 for non-admins (old stayed on the page after Descope sign-in)

#### /wallets/deposit

- [x] Fees `vFeeDetail('Deposit'|'Withdrawal','1.0')` (null on failure) — CHANGED to server-side, new: `fm/load.ts:18-27`
- [x] Airwallex hosted redirect (no embedded Elements): `loadAirwallex` then `redirectToCheckout` — new: `fm/deposit-view.tsx:37-45,83-92`
- [x] **env = sandbox**: `env: 'demo'` hard-coded in both calls — new: `fm/deposit-view.tsx:39,85` (old `'prod'`, argon `deposit/+page.svelte:40,152`). Never prod. See gap list: `NEXT_PUBLIC_AIRWALLEX_ENV` is not read (grep `AIRWALLEX` in src/.env.example: no hits besides plan doc).
- [x] `vPaymentCreate(wallet.id,'1.0',{amount,currency:'SGD'},{userId})` with layout wallet + own principal id — new: `fm/deposit-view.tsx:69`, `src/app/wallets/deposit/page.tsx:10-11`
- [x] `intent_id = externalReference`, `client_secret = secret`, currency SGD — new: `fm/deposit-view.tsx:86-88`; extra guard if either missing (`:77-81`)
- [x] **Return URLs** `${base}/wallets/deposit/{success,failed,cancel}`, no query params; base from `APP_BASE_URL` (trailing `/` stripped, fallback `http://localhost:3000`) — new: `fm/deposit-view.tsx:89-91`, `src/app/wallets/deposit/page.tsx:7` (`APP_BASE_URL` required by `src/lib/env.server.ts:10`)
- [x] **Amount ≥ 5, finite, ≤ 2 dp** (coerce) — new: `fm/schema.ts:301-315`; submit disabled until valid & SDK ready (`fm/deposit-view.tsx:65,172`); amount sent as number (`parsed.data.amount`)
- [x] Keypad sheet: cents buffer, leading zeros stripped, ⌫, C, chips 10/25/50/100 set buffer ×100, confirm `(buffer/100).toFixed(2)`, re-seed on open, Enter confirm, Escape/close do not touch amount — new: `fm/deposit-view.tsx:53-63,106-113,181-227`
- [~] Quick chips also on the page itself (set amount directly) — CHANGED/extra, new: `fm/deposit-view.tsx:116-129`
- [x] Fee notice: describeFee, isZeroFee hides, unknown deposit ⇒ "free", unknown withdraw ⇒ generic — new: `fm/deposit-view.tsx:135-160`, `fm/fee.ts`
- [~] Extra: fee amount line and "Balance after top-up" = `usable + amount` (fee ignored) — new: `fm/deposit-view.tsx:131-134,138-141`
- [~] Error → `toast.error(e.detail ?? e.type)` — CHANGED: inline `role=alert` (`fm/deposit-view.tsx:72-75,167-171`)
- [x] Current balance shown — new: `fm/deposit-view.tsx:102`

#### /wallets/deposit/success

- [x] Layout-time balance, no settlement check, button → `/wallets/{id}` — new: `fm/deposit-view.tsx:254-267`; extra "Refresh balance" (`:259-263`)
- [~] Lottie — DELIBERATE (plan §5.7): icon, `:240-249`

#### /wallets/deposit/cancel

- [x] Button → own wallet — new: `fm/deposit-view.tsx:265`
- [~] Lottie dropped — DELIBERATE

#### /wallets/deposit/failed

- [x] "Try again" → `/wallets/deposit` — new: `fm/deposit-view.tsx:265-266`
- [~] Lottie dropped — DELIBERATE

#### /withdrawals

- [x] Load reads only 8 server filters (`id,userId,completerId,min,max,status,before,after`) — new: `src/app/withdrawals/page.tsx:11-14`, cache key excludes search/page (`fm/load.ts:28-29`)
- [x] **Chunk loop `Limit=100`, `Skip+=100`, stop on short page, cap 5000 (≤50 calls)** — new: `fm/load.ts:35-55`, constants `fm/withdrawal-list.ts:17,28`. New also slices to never exceed 5000 rows (`:53`). Min/Max `parseFloat`, empty → undefined (`:42-43`). Error on any chunk → error page (`:52`) — same as old `routes/withdrawals/+page.ts:46-49`.
- [~] Non-admin scoping — CHANGED (stricter): server forces `userId=own` (`page.tsx:15`); old trusted `?userId=` from nav
- [x] Status filter (6 statuses incl. `Cancel`, `RequireManualIntervention`) — new: `fm/withdrawals-view.tsx:44,192-199`
- [x] Admin-only `id / userId / completerId` inputs — new: `fm/withdrawals-view.tsx:200-206`
- [x] after/before date filters as `dd-MM-yyyy` — new: `fm/withdrawals-view.tsx:207-208`, `fm/ui.tsx:71-76`
- [x] min/max have no input (deep-link only) — same (`fm/withdrawals-view.tsx:190-209` has none)
- [x] 400 ms debounce on text inputs; URL source of truth; back/forward re-seeds — new: `fm/ui.tsx:95-99,106-118`
- [x] Client search (`withdrawalMatchesSearch`) without server reload (`history.replaceState`) — new: `fm/ui.tsx:114`, `fm/withdrawals-view.tsx:166`
- [x] 20/page, `pageFromParam`, clamp to last page, pager only when >20, "from–to of total" + prev/next — new: `fm/withdrawals-view.tsx:167-174,240-262`
- [x] Row card: card-refund title key / `amountToPayNow`, date, status badge, payout details, "View details" — new: `fm/withdrawals-view.tsx:215-236`
- [~] Title amount — CHANGED: Completed rows with payout show NET (`fm/withdrawals-view.tsx:50-52`); old showed `record.amount` (argon `routes/withdrawals/+page.svelte:354-359`)
- [x] Pending actions: admin Approve (card only), CompleteManual, Reject; anyone Cancel with own id — new: `fm/withdrawal-actions.tsx:130-139`, `fm/withdrawals-view.tsx:228`
- [~] Extra: admin Reconcile/RMI actions also on list cards — `fm/withdrawal-actions.tsx:140-155`
- [x] **Owner CSV export**: button iff `roles.some(r=>r.toLowerCase()==='owner')` — `src/app/withdrawals/page.tsx:21`, `fm/withdrawals-view.tsx:183`; search hint — `:144-146`; `buildExportQuery(withdrawalFiltersFromUrl)` — `:101-103`; Accept header — `:104`; 401 ⇒ re-auth (`/sign-in?returnTo=`) — `:106-112`; 403/404/problem via `exportErrorMessage` — `:113-121`; filename from Content-Disposition else fallback — `:125-126`; blob download w/ deferred revoke — `:123-134`. Proxy forwards `content-disposition` (`src/app/api/zinc/[...path]/route.ts:15`). Non-admin owner export scoped to own userId (`:183`, `:102`).
- [~] Export transport — DELIBERATE: via `/api/zinc` proxy instead of bearer fetch
- [x] Create (see below), Approve 409 `insufficient_refundable_pool` → `poolShrank` — new: `fm/withdrawal-actions.tsx:106-113` (inline instead of toast)
- [x] **CreateWithdrawal**: lazy parallel load fee/pool/settings, settings fallback `DEFAULT_WITHDRAWAL_SETTINGS` — `fm/create-withdrawal.tsx:69-83`; `methodAvailability` (card iff enabled; PayNow Enabled/Disabled→hidden/FallbackOnly→`amount > pool`) — `fm/withdrawal.ts:62-81`; default CardRefund + flip back with `backToCard` notice — `fm/create-withdrawal.tsx:41,46-51,84-94`; card requires pool loaded and > 0 — `:57-63`; schema amount coerce `>0`, `≤ usable`, finite, card `≤ pool`, PayNow `/^\d{8}$/` — `fm/withdrawal.ts:97-123`; request body per method (no payNowNumber for card) — `fm/withdrawal.ts:131-138`; fee preview `calcFee` banker's rounding, net, hidden at 0%+$0/unknown — `fm/create-withdrawal.tsx:64-68,276-284`, `fm/fee.ts:4-6`; success toast + close + refresh — `:107-112`. Extra review step + "Max" button (`:140-141,158-164`).
- [x] **Cancel / Reject note** required, length 2..4096 (no trim, same as old zod) — `fm/withdrawal-actions.tsx:72-75`; `vWithdrawalCancelCreate(id,userId,'1.0',{note})` / `vWithdrawalRejectCreate(id,'1.0',{note})` — `:87-89`
- [x] CompleteManual: fee load if no payout.fee, net = `withdrawalNet`, submit blocked until net + file, handPaid copy for parked card refunds — `fm/withdrawal-actions.tsx:47-48,60-68,76,219-259,277`
- [x] Helper tests kept: withdrawal 55, withdrawal-export 29, withdrawal-list 26, transfer 2 (rg count over `fm/*.test.ts`) — matches inventory

#### /withdrawals/[withdrawal_id]

- [x] `vWithdrawalDetail2(id,'1',{userId})` own id for non-admin — new: `src/app/withdrawals/[withdrawal_id]/page.tsx:8-12`
- [x] Header: title, id, method label, status badge, payout details, date — new: `fm/withdrawals-view.tsx:282-294`
- [~] Requester link `/users/{id}` + HoverCard for all — CHANGED: link admin-only, plain name otherwise (`fm/withdrawals-view.tsx:295-304`) — consistent with deliberate /users admin-only
- [x] Admin "Reconcile now" when Processing → `vWithdrawalReconcileCreate` — `fm/withdrawal-actions.tsx:93,140-141`
- [x] Pending actions (admin Approve-if-card / CompleteManual / Reject; everyone Cancel with `withdrawal.user.id`) — `fm/withdrawals-view.tsx:325`, `fm/withdrawal-actions.tsx:130-139`
- [~] RMI alert — CHANGED: shown only when `rmi && admin` (`fm/withdrawals-view.tsx:306`); old showed title/description/confirmation/slice-error lines to everyone, only the action buttons were admin (argon `Withdrawal.svelte:173-196`)
- [x] RMI actions: ForceComplete (`vWithdrawalCompletePayoutCreate`, disabled w/o confirmationNumber), CompleteManual (card), Reject (`rmi.reject` label), Requeue (destructive, warning) — `fm/withdrawal-actions.tsx:142-155,164,171`
- [x] Slice errors listed — `fm/withdrawals-view.tsx:318-322,394-398`
- [x] Refund slices: progress stages, typical/slow days, copy id via clipboard, `shortenId` — `fm/withdrawals-view.tsx:326-413`
- [x] Complete card: completedAt, completer, note (or noNote), receipt image — `fm/withdrawals-view.tsx:415-439` (gated also on status ∈ Completed/Cancel/Rejected; old only on `complete != null`)
- [ ] Sign-in return lands back on this withdrawal — MISSING: `requireViewer('/withdrawals')` (page.tsx:6) drops the id

#### /transactions

- [x] `vTransactionDetail('1',{userId,Search,After,Before,TransactionType})` — new: `fm/load.ts:63-76`
- [~] Non-admin scoping — CHANGED (stricter): server forces own `userId` (`src/app/transactions/page.tsx:11`)
- [x] Filters: search, admin-only userId, type select with "none" first + 12 types, after/before dd-MM-yyyy — `fm/transactions-view.tsx:168-213`
- [~] Every keystroke → goto; DateRangePicker — CHANGED: 400 ms debounce; two native date inputs (`fm/ui.tsx:118`, `fm/transactions-view.tsx:210-211`)
- [x] Columns name/type(i18n)/date/amount/from/to; row → `/transactions/{id}` — `fm/transactions-view.tsx:214-240`
- [x] Header balance; no pagination — `fm/transactions-view.tsx:194-197`

#### /transactions/[transaction_id]

- [x] `vTransactionDetail2(id,'1',{userId})`, undefined for admin — `src/app/transactions/[transaction_id]/page.tsx:8-12`
- [x] name, id, type badge, description, from/to, amount, date — `fm/transactions-view.tsx:249-272`
- [x] Wallet link always — `:276-278`
- [~] User link only for admins — DELIBERATE (plan §4 B note), `:279-283`
- [ ] Sign-in return lands back on the transaction — MISSING: `requireViewer('/transactions')` (page.tsx:6)

### Group C — Admin ops (/users, /users/[user_id], /discounts, /costs, /fees)

Paths: OLD = `argon/` (nitroso), NEW = `argon-wt-integration/`. `AO` = NEW `src/features/admin-ops`.

#### /users

- [x] Admin-only, 404 otherwise — new: `src/app/users/page.tsx:24` (`requireAdmin` → `notFound()`, `src/lib/auth/viewer.ts` requireAdmin)
- [x] Params `username,userId,email` read from URL — new: `src/app/users/page.tsx:18-22`
- [x] `vUserDetail('1',{Limit:100,Username?,Id?,Email?})`, empty omitted — new: `AO/users/load.ts:10-19`
- [x] Empty params omitted from URL — new: `AO/users/query.ts` `filtersToQuery` (users-view.tsx:85)
- [~] Search on every keystroke — CHANGED: 300 ms debounce + `router.replace`, new: `AO/users/users-view.tsx:23,83-92`
- [x] No pagination beyond 100 — new: `load.ts:10` (no pager in view)
- [x] Card fields: avatar initial (`'U'` fallback), username, id, email or `notAvailable`, verified/unverified — new: `users-view.tsx:47-58,100-126`
- [x] Role chips: token roles filled, extraRoles outlined, `noRoles` — new: `users-view.tsx:26-45`
- [~] InfoTip with `extraRolesTip` — CHANGED: shown as footer text, new: `users-view.tsx:195`
- [x] "View details" → `/users/{id}` — new: `users-view.tsx:191` (rowHref)
- [x] Empty → `noUsersFound`; error → problem view — new: `users-view.tsx:193`, `page.tsx:31`
- [+] Extra: wiped badge, clear-filters button, result count (`users-view.tsx:119,180,177`)

#### /users/[user_id]

- [~] Gate — CHANGED (deliberate, plan §4 C): `requireAdmin`, new: `src/app/users/[user_id]/page.tsx:18`
- [x] Load `vUserDetail2(userId,'1')` — new: `AO/users/load.ts:23-26`
- [~] Not-found → old `Page notFoundMessage=userNotFound`; new `notFound()` on 404 — `page.tsx:20`
- [x] Quick nav `/transactions|/bookings|/passengers|/withdrawals?userId=` — new: `AO/users/user-detail.tsx:59-64`
- [x] Wiped banner when `isWipedUser` (`deleted-` prefix) — new: `user-detail.tsx:57,88-94`, `AO/users/wipe.ts:226-230`
- [x] Roles card + danger zone hidden when wiped — new: `user-detail.tsx:118,151`
- [x] Add role `vUserRolesCreate(userId,role,'1')`, regex `/^[a-z0-9_-]{1,64}$/`, lower-cased on input, `roleInvalid` shown — new: `user-detail.tsx:42,175,271,273-275`
- [x] Remove role confirm dialog → `vUserRolesDelete` — new: `user-detail.tsx:187-200,287-300`
- [x] Token roles not removable (only extra roles have ×) — new: `user-detail.tsx:210-227`
- [x] Toast + refresh after role mutations — new: `user-detail.tsx:182-184,197-199` (`router.refresh()` ≈ `invalidateAll`)
- [x] Wipe `vUserWipeCreate(userId,'1')`; confirm = typed username exact AND ack checkbox — new: `user-detail.tsx:316,320,418`
- [x] Wipe 409 mapping wallet_not_empty / withdrawal_in_flight / already_wiped (close + refresh) / else detail — new: `user-detail.tsx:328-335`, `wipe.ts:232-244`; tests 8 = 8 (`AO/users/wipe.test.ts`)
- [x] UserPayments: `vPaymentDetail('1',{WalletId,Limit:20,Skip:payments.length})`, dedupe by id, `hasMore=len===20`, copy-id, load-error toast — new: `AO/users/user-payments.tsx:18,46-69,77-84`
- [~] Wallet card — CHANGED: shows usable / bookingReserve / withdrawReserve + "Manage wallet" link to `/wallets/{id}` (`user-detail.tsx:120-147`); argon's inline AdminIn/AdminOut/Promo dialogs and "Deposit" button (`Wallets/Wallet.svelte:30-33,60-69`) are not on this page. Admin credit/debit/promo still exist at `features/money/wallet-view.tsx:57-60`.

#### /discounts

- [x] Admin-only 404 — new: `src/app/discounts/page.tsx:23`
- [x] Params `search,discountType,matchMode,disabled` — new: `page.tsx:17-22`, `AO/discounts/logic.ts:31-43`
- [x] `vDiscountDetail('1',{Search,DiscountType,MatchMode,Disabled?})`, `Disabled` only when non-empty, `=== 'true'` — new: `logic.ts:46-59`, `load.ts:14`
- [x] Status filter keyed `'true'`=Disabled/`'false'`=Enabled; type Percentage|Flat; mode All|Any|None — new: `AO/discounts/status.ts`, `discounts-view.tsx:389-391`
- [~] Filter changes → URL. CHANGED: search debounced 300 ms, empty params omitted (argon always wrote all four), `router.replace` — new: `discounts-view.tsx:332-339`, `logic.ts:62-70`
- [x] List reversed client-side — new: `logic.ts:77-79`, `page.tsx:26`
- [x] Card: amount display (Percentage ×100 ≤1 dp %, Flat money) — new: `logic.ts:84-90`
- [x] Matcher chips (date, time, day, direction, lead "≥ N h", window from/until/→) — new: `logic.ts:104-120`, `discount-card.tsx:30-39`
- [x] Target list joined AND (All) / OR — new: `discount-card.tsx:93`
- [x] Enable switch → `vDiscountUpdate` with whole record+target, toggled `status.disabled`; enabled/disabled toast — new: `logic.ts:269-275`, `discount-card.tsx:42-53`
- [x] Create/Update: `vDiscountCreate('1.0')` / `vDiscountUpdate(id,'1.0')`; Percentage ÷100 on submit, ×100 on seed; reseed on open — new: `discount-form-dialog.tsx:63-80,106-108`, `logic.ts:179-199,233-266`
- [x] Zod rules: name 1–256, description 2–2048, amount ≥0, match `Role|UserId` + value 1–256, mode enum — new: `logic.ts:208-225`
- [~] CHANGED (stricter): empty amount rejected (argon coerced '' → 0) and Percentage >100 rejected — new: `logic.ts:202-206,216`
- [x] Add-target disabled when mode None — new: `discount-form-dialog.tsx:300`
- [x] SlotMatchers: optional switches date/time (HALF_HOURS)/day/direction/lead at-least (`[6,12,24,48,72,96]`)/effective/expiry, local tz → UTC ISO, missing-value + `windowOrder` errors, `dd-MM-yyyy` — new: `AO/shared/matchers.ts:62-162`, `AO/shared/times.ts`, `AO/shared/slot-matchers.tsx:13,29,51,150,188,198`
- [x] Delete: type `record.name` exactly → `vDiscountDelete(id,'1.0')`, toast + refresh — new: `delete-dialog.tsx:34-49`, `logic.ts:278-280`

#### /costs

- [x] Admin-only 404 — new: `src/app/costs/page.tsx:14`
- [x] Five reads in parallel (`vCostDetail`, `vCostPoliciesDetail`, `vBookingPrioritySettingsDetail`, `vTimingDetail` JToW + WToJ), any failure → problem page — new: `AO/costs/load.ts:22-33`, `page.tsx:16`
- [x] Base cost: current from `costs[0].cost`; required / numeric / >0 (0 rejected); button disabled until valid; `vCostCreate('1',{cost})`; toast `costUpdated`; refresh — new: `costs-view.tsx:185`, `base-cost.ts:8-14`, `base-cost-card.tsx:26-39,77`
- [x] Policies table: name, matches (date/time/day/direction/leadUnder/else matchesAll), adjustment badge (≥0 danger, <0 success), window (always/from/until/→), enabled switch, edit/delete — new: `costs-view.tsx:66-90,116-172`
- [x] Toggle = full-replace `vCostPoliciesUpdate(id,'1',fullBody)`, refresh even on error — new: `costs-view.tsx:92-101`, `policy-form.ts:86-97`
- [x] Delete confirm dialog → `vCostPoliciesDelete` — new: `costs-view.tsx:103-115,244-249`
- [x] PolicyDialog: seeds each open (keyed content), name required, sign toggle, amount >0 ≤2 dp, percent ≤100, matcher switches + missing errors, windowOrder, time options from schedule slots per direction (fallback HALF_HOURS, `withValue`), lead-under `LEAD_TIME_HOURS`, signed amount + `isPercentage` — new: `policy-dialog.tsx:62,98-99,111-122`, `policy-form.ts:22-80`
- [x] PrioritySection: up/down reorder, remove, add, allow/deny, targets, SGT window, min/max hours, fee kind, slot cap; `policiesValid` gate; `vBookingPrioritySettingsCreate('1',{policies})`; remount after refresh — new: `priority-section.tsx:38-66,141-166`, `costs-view.tsx:218`; `priority-policies.ts` and `priority-targets.ts` are byte-identical to argon apart from imports (diff empty); tests 4 = 4, 11 = 11; lead-time tests 2 → `AO/shared/times.test.ts:20-31`
- [x] KtmbFxSection NOT on /costs (argon same; belongs to /analysis, group D)
- [+] Extra: cost history list (`costs-view.tsx:220-233`)

#### /fees

- [x] Admin-only 404 — new: `src/app/fees/page.tsx:13`
- [~] Loading: argon fetched per type client-side in `onMount`; NEW reads `vFeeDetail`/`vFeeUpcomingDetail` per type + `vWithdrawalSettingsCurrentDetail` server-side, per-section failure flags kept — new: `AO/fees/load.ts:23-51` (deliberate, §5 #1)
- [x] FEE_TYPES Withdrawal/Deposit/Termination; current-fee card, queue, checkboxes, Add / Cancel selected — new: `fee.ts:85`, `fee-section.tsx`
- [x] Selection pruned to ids still queued — new: `fee-section.tsx:41-43`
- [x] Per-section load-failed state + retry — new: `fee-section.tsx:96,142`
- [x] Add dialog seeded with current fee (2 dp), `min` = local now minute — new: `add-form.ts:23-37`, `add-dialog.tsx:44-45,103`
- [x] setFeeSchema: '' ≠ 0, pct 0..100, flat 0..10000, ≤2 dp, cap '' or >0 ≤100000 ≤2 dp, effectiveAt optional valid + future — new: `add-form.ts:39-68` (tests 7)
- [x] `vFeeCreate(type,'1.0',{percentage,flatAmount,effectiveAt ISO|null,cap|null})`; `scheduled` from sent value; scheduledSuccess/success toast; refresh; close — new: `add-form.ts:71-78`, `add-dialog.tsx:56-78`
- [x] Cancel: warning dialog, sequential `vFeeDelete(id,'1.0')`, cancelSuccess / cancelPartial, reload queue + live fee — new: `fee-section.tsx:47-67,186-197`
- [x] `describeFee` / `calcFee` (banker's rounding, cap, amount clamp) — new: `fee.ts:95-118` (tests 5)
- [x] Withdrawal settings: cardRefund + sweep switches, payNowMode select, unknown mode → FallbackOnly, Save → `vWithdrawalSettingsCreate`, error snaps back, always re-read — new: `withdrawal-settings.tsx:16-55,118-123`
- [x] Announcements: type select, event select (default = omit changeId), type change resets event, reasoning trimmed/omitted, test send `vAnnouncementFeeCreate2(userId.trim(),'1.0',body)` with `sendSuccess{email}`, broadcast behind destructive confirm `vAnnouncementFeeCreate('1.0',body)` with `broadcastSuccess{sent,failed}` — new: `announcement-card.tsx:31-37,49-83,99-100,170,200-215`

### Group D — Insights (/stats, /analysis, /pnl, /partners, /partners/invoices)

NEW root: `/home/kirin/Workspace/atomi/snatcherseal/argon-wt-integration` (paths below relative to it). OLD root: `/home/kirin/Workspace/atomi/nitroso/argon`.
Method note: the pure helper modules were diffed against argon after stripping quotes/semicolons/comments and remapping `$lib`→`@/lib`. `stats.ts`, `travel-stats.ts`, `pnl.ts`, `terminal.ts`, `analysis.ts`, `partners.ts` and `invoices.ts` show no logic changes; only import paths differ. `invoice-api.ts` has one change: it sends the bearer only when `accessToken` is non-empty (`invoice-api.ts:~118`). Every math, validation, zero-fill and blocking rule listed in the inventory for these routes is therefore the same as argon.

#### /stats

- [x] Admin-only 404: `src/app/stats/page.tsx:6`.
- [x] Milestones load first; a failure is silent (non-fatal, same as argon): `stats/load.ts:8-9`. NOTE: `milestoneProblem` is returned but never rendered. grep `milestoneProblem` hits only `load.ts`. Argon also only did `console.error`, so this is not a regression.
- [x] Default `after` = latest milestone ≤ today, else today−90d: `stats/query.ts:20-27`. `before` = today SGT: `stats/load.ts:13`.
- [x] ONE `vBookingStatsDetail('1',{after,before})` per range, lowercase keys: `stats-view.tsx:66-67`. Race guard via the `active` flag: `stats-view.tsx:63-80`.
- [x] Travel loads after stats settle: `vBookingAnalysisTravelDetail('1',{After,Before})` at `stats-view.tsx:82-100`. Default today..+30: `load.ts:14`. A 404 shows the `travelDate.unsupported` empty state: `stats-view.tsx:343-344`.
- [x] Tabs `overview|matrix|leadTime|demand|delivery|travelDay`: `query.ts:6`. `queueDepth`→`demand` alias: `query.ts:33`.
- [x] URL state `tab,from,to,dir,day,time,bucket,demand,dlv,priority,def,mode`, with defaults omitted: `query.ts:28-46`, `stats-view.tsx:54-61`. Tab switch PUSHes (`:313`); everything else REPLACEs.
- [x] Time normalised to HH:mm:ss: `query.ts:31,38`. Time options are scoped to the selected direction: `stats-view.tsx:102-104`. A stale time is cleared only after this range's rows have settled: `stats-view.tsx:106-112`.
- [x] Bucket mode per/le/ge applies to the lead filter, demand filter, lead table and delivery distribution: `query.ts:48-57`, `stats-view.tsx:119-120,148-157,169-174`. The demand table stays exact-match, as in argon (`+page.svelte:382-385`): `stats-view.tsx:158-167`.
- [x] Success definition refund/refundCancel, delivery cutoff → timely, rate thresholds 80/50: `stats.ts` (verbatim port). Legend: `stats-view.tsx:490-495`.
- [x] Matrix row tint uses the first direction seen per time: `stats-view.tsx:467`.
- [x] Milestone select is derived from `from === milestone.date`, so a manual range change clears it automatically: `stats-view.tsx:218-227`.
- [x] MilestoneManage: label trimmed 1–256 (`maxLength=256`), date required, two-tap arm→confirm delete, toasts, refresh after change: `stats/milestones.tsx:29-54,95`.
- [x] Travel table shows quarters 0/6/12/18 summed across directions, plus a total row: `stats-view.tsx:178-198,369-385`.
- [~] Milestone manage is shown to every viewer of the page. CHANGED: argon used a redundant client `isAdmin` check; the page is admin-gated anyway: `stats-view.tsx:209`.

#### /analysis

- [x] Admin-only 404: `src/app/analysis/page.tsx:6`.
- [x] Tabs overview/monthly/byday/profit/boosts/payments/withdrawals/costs via `pickParam`, unknown → overview: `analysis-view.tsx:58`.
- [x] URL `tab,from,to,dir,day,boost`, defaults omitted (last 30 days SGT: `analysis/load.ts:10`). Tab and boost-page changes PUSH, others REPLACE: `analysis-view.tsx:64-79,163,421,430`. A range change resets `boost`: `:74`.
- [x] Sequence: `vBookingAnalysisDetail`, then `vPaymentCapturedDetail(Limit:100)`. The captured toast fires only when analysis succeeded: `use-analysis.ts:36-54`. After that, profit, withdrawals (terminal P&L zero-filled) and boosts load in parallel, each with its own race guard: `use-analysis.ts:56-122`.
- [x] Boosts are 50/page with `Skip`. `clampBoostSkip` rewrites the URL when the page is out of range: `use-analysis.ts:17,94-117`. The direction filter applies to the current page only: `analysis-view.tsx:118`.
- [x] Gateway-fee sync (`vPaymentGatewayFeesSyncCreate`) toasts synced/missing, adds an extra toast when `hasMore`, then reloads: `analysis-view.tsx:80-93`.
- [x] Copy payment id (clipboard + toast) and `shortenId` 10/4: `analysis-view.tsx:94-101,106`.
- [x] By-day select plus prev/next stepper (newest first): `analysis-view.tsx:119-127,408+`. Profit pivot with incomplete-cost `*`: `:480+`. Boost badges admin/free-targeted: `:541+`. Components sorted by totalDelta desc with kind colours: `:116,~280`.
- [x] Costs tab is the FX card. The rate is decimal (0,1000] with ≤6dp, the effective time must be in the future, `min` = next minute, and the scheduled/immediate toast is shown: `fx-section.tsx:26-58`, `ktmb-fx.ts:182-196`.
- [x] History gate note: `analysis-view.tsx:158` (`HistoryNote`, range-triggered, sessionStorage key shared, same as argon).
- [~] FX loads on the server on every request instead of lazily when the Costs tab mounts: `analysis/load.ts:9`. Behaviour is the same.

#### /pnl

- [x] Admin-only 404: `src/app/pnl/page.tsx:7`.
- [x] Both fetches are independent and each can fail on its own (per-tab `ProblemState`): `pnl/load.ts:9-12`, `pnl-view.tsx:345-347,366-368`.
- [x] Default range = last 6 months SGT. Real-calendar validation and from>to → defaults: `insights/query.ts:61-86`.
- [x] Tabs earned/cash. `tab` is omitted for earned. A tab switch PUSHes (`pnl-view.tsx:80-85`); a range change REPLACEs (`:74-79`).
- [x] Zero-fill across the range for both tables: `pnl-view.tsx:66-69`.
- [x] Uncosted `*` and estimated `*`, with notes: `pnl-view.tsx:115,129,322-343`. Infra `*` unless `settings`, prorated note: `:155-165`. `missing` → destructive banner: `:240-244`.
- [x] EBITDA, profit % ("—" when revenue is 0), totals via `terminalTotals`: `pnl-view.tsx:167-178,246-282`.
- [x] Accordion opens one month at a time: `pnl-view.tsx:55,97,283-321`.
- [x] Cash net = `pnlCashNet`: `pnl-view.tsx:196`.
- [x] History gate note: `pnl-view.tsx:226`.
- [ ] Muted empty-month rows (`terminalRowEmpty`/`cashRowEmpty` → `text-muted-foreground/60`, old `pnl/+page.svelte:208-216,488,748`) — MISSING (grep `RowEmpty` in `src/features/insights`: no hits).
- [~] `from`/`to` are always written to the URL. CHANGED: argon omitted them when they matched the defaults. `pnl-view.tsx:74-78`. Harmless.

#### /partners

- [x] Admin + owner both required, 404 otherwise: `src/app/partners/page.tsx:9-10`.
- [x] The partners fetch is required: an error shows `ProblemState` and blanks the page (`partners/load.ts:8-9`, `page.tsx:28`). The candidates fetch is soft (`[]`): `load.ts:12,18`.
- [x] Candidate pool: first 100 users. It excludes partner-tagged users, empty ids and existing partners. It filters case-insensitively on username/email and shows the top 10: `partners-view.tsx:74-80`. `noMatch`/`noMoreCandidates` at `:~312`.
- [x] Tag: `vUserRolesCreate(id,'partner','1')`, then a toast and select+PUSH: `partners-view.tsx:93-105`. Untag goes through a confirm Dialog, then `vUserRolesDelete`, a toast, and clears the selection when needed: `:106-119,408-426`.
- [x] URL `selected/from/to` (MM-yyyy). `to` → last day of the month. Invalid or from>to → defaults (last 6 months): `page.tsx:12-26`. Selection PUSHes, range REPLACEs: `partners-view.tsx:84-92,336,351`.
- [x] P&L `vUserPnlDetail(id,'1',{After,Before})` is loaded server-side only when `selected` is a real partner: `load.ts:10-13`. Zero-fill and totals: `partners-view.tsx:81-82`.
- [x] Columns (tickets avg/count/margin, boosts, passengers, collected, KTMB cost, we earned, they profit, top-up or "settled" hint), the money-movement expander and the total row: `partners-view.tsx:126-~215,380-400`. LIST prices 10/10 in `partners.ts`.
- [x] Empty states: no selection `:360-363`, list empty `:~273`, no email `:~259`, P&L error `:364-365`.
- [~] Optional `fromDay`/`toDay` keep exact day picks across refresh; the month-bound semantics stay: `page.tsx:17-22`. Additive.
- [~] Adds `HistoryNote` (argon had none on /partners even though zinc clamps `/User/{id}/pnl`): `partners-view.tsx:359`. Additive.
- [ ] Nav link requires admin AND owner — CHANGED to owner-only: `nav-model.ts:105-110`. See gaps.

#### /partners/invoices

- [x] Admin + owner both required, 404 otherwise: `src/app/partners/invoices/page.tsx:15-16`.
- [x] Month picker: last 18 SGT months, newest first, never the current month (`invoices.ts:714` default 18; `page.tsx:19-21`). `?month=` in the URL and the page remounts per month (`page.tsx:23`, `invoices-view.tsx:101-108`).
- [x] Inputs, settings, list and fare history load in parallel on the server: `load.ts:16-21`. Each failure shows its own error: `load.ts:30-35`.
- [x] Hand-rolled endpoints go through the same-origin `/api/zinc` proxy with no bearer in the browser: `use-invoices.ts:14-19`, `proxy.test.ts`, `src/app/api/zinc/[...path]/route.ts:44-51`.
- [x] **401 / expired-token re-auth**: the server load redirects to `/sign-in?returnTo=/partners/invoices?month=…` when any call returns 401 (`load.ts:22-24`). Client calls do `window.location.assign('/sign-in?returnTo=…')` once (guarded by `reauthing`) with no toast (`use-invoices.ts:51-68`). An expired or missing Logto token makes the proxy forward without a bearer (`route.ts:25-32,50-51`), so zinc returns 401 and the same reauth path runs. `/sign-in` always starts the Logto sign-in (`src/app/sign-in/route.ts`). DELIBERATE: Logto replaces `signIn("descope")`, and the token stays server-side.
- [x] Blocking reasons (noInputs/noTopups/noTerms/noPartners/noFare/noTickets) disable Preview: `use-invoices.ts:127`, `invoices-view.tsx:116-138,357`.
- [x] Manual fields `inv-seq…inv-rec-tickets`: `invoices-view.tsx:247-338`. Coercion blank/NaN→0: `manual-draft.ts:15-18`.
- [x] Stale detection by JSON key disables Save/Issue/Open doc: `use-invoices.ts:141-143`, `invoices-view.tsx:63,413,417,512-521`.
- [x] Save draft uses `ticketBasis:'status_today'` and `periodMonth` = dd-MM-yyyy of the 1st: `use-invoices.ts:162-183`. Issue = confirm dialog, then save draft, then `/issue`: `:197-215`. Void requires a non-blank trimmed reason: `:217-233`, `invoices-view.tsx:552`.
- [x] Documents: blob URL plus `window.open`; a blocked popup downloads `invoice-<MM-yyyy>.html`; the URL is revoked after 60 s; a `documentBusy` lock prevents double opens: `use-invoices.ts:235-275`.
- [x] Stored list: `statusVariant` badges, per-partner docs, void: `invoices-view.tsx:~429-490`.
- [x] Settings (terms and partner forms) use the same validators (`settingsErrors`/`partnerErrors`, suffix uppercasing via `assemblePartnerRequest`). Suggested-terms and suggested-partner banners, and "edit partner" seeds `active:true`: `invoice-settings.tsx:45-46,71,89,130,316,362`.
- [x] KTMB fare: `both` posts JToW then WToJ in order and stops on the first failure. After that it reloads history and runs `load(true)` (keeps manual inputs): `invoice-settings.tsx:107-122`. Card anchors `#ktmb-fare` / `#invoice-settings`: `:135,231`.
- [x] Toast message = problem `detail` ?? `title` ?? fallback: `invoice-api.ts` `errorMessage` (unchanged).
- [ ] Nav link requires admin AND owner — CHANGED to owner-only: `nav-model.ts:105-110`. See gaps.

### Global / shell

- [x] Header logo → `/` — new: `components/shell/site-header.tsx:20`
- [~] "Book now" (`/schedules`) only when signed in — CHANGED: primary nav Book / Trips / Wallet shown only when registered, `site-header.tsx:24-33`, `nav-model.ts:82-86`; mobile tab bar `bottom-nav.tsx:16`
- [x] Anonymous: Sign in button — new: `site-header.tsx:45-51` (`/sign-in` with no `returnTo` → lands on `/`, old returned to current page; minor)
- [ ] LanguagePicker always in header (anonymous too) — MISSING for anonymous/unregistered-without-menu visitors: picker only lives inside `AccountSheet` (`account-menu.tsx:83`), which renders only when `nav.signedIn` (`site-header.tsx:45`). rg `LanguagePicker` → only `account-menu.tsx`. Same for theme toggle (`ThemePicker`, `account-menu.tsx:84`).
- [~] Language names: `English / 中文 / Bahasa Melayu` → `Bahasa` — CHANGED, `language-picker.tsx:10`
- [x] Picker writes cookie `locale`, path `/`, 1 year, `sameSite=lax`; sets `document.documentElement.lang`; no reload/URL prefix (now `router.refresh()`) — new: `i18n/actions.ts:6-9`, `language-picker.tsx:32-36`
- [x] Locale resolution: cookie authoritative (tampered → en, no Accept-Language fallback) → Accept-Language q-sorted primary subtag → en — new: `lib/i18n/resolve.ts:36-47`, `i18n/request.ts:10-20`
- [x] Admin links `/costs,/discounts,/fees,/stats,/analysis,/pnl,/wallets,/users` only for `admin` — new: `nav-model.ts:93-104`
- [ ] Owner links nested under admin (require admin AND owner) — CHANGED/BUG: `owner` links shown for any `owner` role (`nav-model.ts:105`), but the pages require both (`app/partners/page.tsx`, `app/partners/invoices/page.tsx` call `requireAdmin` + `requireOwner`) → owner-only non-admin sees links that 404
- [x] Non-admin `/bookings,/passengers,/withdrawals,/transactions` with `?userId=<own id>`; admin bare — new: `nav-model.ts:74,84,88-90`
- [x] Balance → `/wallets/{wallet.id}` with `formatMoney(usable ?? 0)` — new: `nav-model.ts:81,85`, `site-header.tsx:36-44` (balance link hidden < sm; mobile has Wallet tab + balance text in sheet `account-menu.tsx:66-70`)
- [x] `/profile` + Log out in menu — new: `nav-model.ts:91`, `account-menu.tsx:85-90`
- [x] Logout: IdP end-session then back to `/` — new: POST `/sign-out` → Logto `signOut(config, baseUrl)` (`app/sign-out/route.ts:9-13`); POST-only (improvement). Descope logout replaced (Logto, deliberate)
- [x] Footer legal links `/policy`, `/privacy`, `/terms` — new: `components/shell/site-footer.tsx:15-25`
- [~] Footer support windows (WhatsApp/Telegram/email/phone), Facebook/Instagram, Paya Lebar address — REMOVED (BunnyBooker contact data; no SnatcherSeal equivalent in `lib/brand.ts`, not listed in plan §5/§7). Owner decision needed: rg `-i 'whatsapp|support|contact'` in `components/shell/` → none
- [x] Unregistered signed-in viewer → /register on every gated page — new: `requireViewer` (`lib/auth/viewer.ts:76-77`); every `app/**/page.tsx` calls `requireViewer`/`requireAdmin`/`getViewer` except `/terms`,`/privacy` (checked with rg over all `page.tsx`); `/` and `/policy` redirect explicitly
- [x] `/terms`, `/privacy` allowed while unregistered; `/policy` not — new: `app/terms/page.tsx`, `app/privacy/page.tsx` (no gate), `app/policy/page.tsx:19`
- [x] Anonymous `/register` → `/`; registered `/register` → `/` — new: `app/register/page.tsx:19`
- [~] Any zinc error loading user → old /register; new: 404 → /register, 401 → treated as signed out (sign in again), other → error boundary — CHANGED, plan §5.2, `lib/auth/viewer.ts:40-44,78-79`
- [x] Anonymous on a gated page → sign-in (with `returnTo`) — new: `lib/auth/viewer.ts:63-65,74-75`
- [x] User sync when id/email/roles drift (order-insensitive roles) → `vUserUpdate`, failures non-blocking — new: `lib/auth/viewer.ts:46-59`, `lib/auth/roles.ts:19-24`
- [x] Re-auth on expiry: old layout forced `signIn('descope')` + "reauthenticating" loader. New: `getSession` returns null when an access token can't be obtained (`lib/auth/session.ts` `getAccessTokenRSC` catch) → `requireViewer` redirects to `/sign-in?returnTo`; the proxy persists refreshed tokens (`src/proxy.ts`, `lib/auth/refresh.ts`); client 401s via proxy → `signInAgain()` in register/profile (`features/account/sign-in-again.ts`), elsewhere `router.refresh()` re-runs the server gate (e.g. `confirm-dialog.tsx:86`)
- [x] Bearer never in the browser; client calls via same-origin `/api/zinc/api/vN/...`, CSRF check on writes, path restricted to `api/v\d+` — new: `app/api/zinc/[...path]/route.ts:17-51` (deliberate, plan §5.1)
- [x] Owner/admin pages 404 (not 403) — new: `lib/auth/viewer.ts:91-102`
- [~] Global Lottie loader / problem store → `loading.tsx` + `error.tsx` + `ProblemState` — CHANGED (plan §5.7)
- [~] Analytics: Fathom only if `NEXT_PUBLIC_FATHOM_SITE_ID`; GA removed — plan §5.8, `components/shell/analytics.tsx:7`

## 3. Missing or changed behaviour

Each item: old behaviour (inventory / old file reference), new behaviour, and the verdict **BUG** or **DELIBERATE** with the reason. The BUG items are ranked in §4.

### Group E: Account & public, checkout, schedules, error_info, global shell

- **/profile: permissions card missing** — Old: shows `session.permissions` card when non-empty (old `routes/profile/+page.svelte:183-191`). New: `Session` has no permissions (`lib/auth/session.ts:11-21`), view has none (rg `-i permission` in `features/account/profile/` → none). Verdict: BUG (Low) — not in plan §5; admins lose a quick view of their token permissions.
- **/profile: raw JWT cards on lapras** — Old: shown on local dev. New: dropped (`app/profile/page.tsx:11-15`). Verdict: DELIBERATE — plan §5.1.
- **/profile: anonymous** — Old: not-found card. New: redirect to sign-in. Verdict: DELIBERATE (consistent gating, harmless).
- **/: reviews, success-rate / money-back / 24-7 claims, 5-step panels** — Old: hard-coded BunnyBooker reviews + claims. New: owner-gated flags all OFF, 3 steps (`features/account/landing/claims.ts:15-29`). Verdict: DELIBERATE (rebrand: BunnyBooker claims cannot be reused) — owner TODO in `claims.ts`.
- **/: zinc error for signed-in user** — Old: /register. New: landing as signed-out. Verdict: DELIBERATE — plan §5.2.
- **/register: debounce + server-side create** — Old: exist check per keystroke, `vUserCreate` from browser with `{username}`. New: 350 ms debounce, server action with token body (`register-form.tsx:20`, `actions.ts:48-58`). Verdict: DELIBERATE (plan §5.1 + group E note "same 401 = re-login rule").
- **/bookings/purchase: param validation, server-side release notice, Review button always enabled** — plan §5.3, §5.5; button change is UX redesign (validation still blocks). Verdict: DELIBERATE.
- **/bookings/purchase/success: passport not in URL; no Lottie** — plan §5.4, §5.7. Verdict: DELIBERATE.
- **error_info: plan says dropped, code keeps them** — NEXTJS-PLAN §5 item 6 is stale for the endpoints; only the client-side error-portal `type` URLs are dropped (`lib/api/problem.ts:32` uses `'local'`). Verdict: DELIBERATE (doc fix needed in `docs/NEXTJS-PLAN.md` §5 item 6).
- **Shell: language + theme pickers unavailable when signed out** — Old: `LanguagePicker` + `LightSwitch` always in header (inventory §3). New: only inside the account sheet, rendered only when signed in (`site-header.tsx:45-51`, `account-menu.tsx:83-84`). Verdict: BUG (Medium) — anonymous visitors on `/`, `/terms`, `/privacy`, `/policy` cannot switch language (zh/ms users who arrive with an English Accept-Language are stuck) or theme.
- **Shell: owner links not nested under admin** — Old: owner links inside admin block (admin AND owner). New: shown for `owner` alone (`nav-model.ts:105`) while pages require both. Verdict: BUG (Low) — dead links for an owner-only account.
- **Shell: footer support contacts / social / address removed** — Old: support windows, WhatsApp/Telegram/email/phone, Facebook/Instagram, address (inventory §3). New: tagline + legal links only (`site-footer.tsx:6-31`). Verdict: DELIBERATE-by-rebrand but undocumented (not in plan §5/§7) — needs an owner decision; users currently have no way to contact support from the site.
- **Shell: Sign in button has no returnTo** — Old: Descope returned to the current page. New: `/sign-in` → `/` (`site-header.tsx:49`, `lib/auth/return-to.ts:2-4`). Verdict: BUG (Low) — e.g. signing in from `/terms` lands on `/`.
- **Shell: re-auth** — Old: forced redirect + "reauthenticating" loader. New: server redirect to `/sign-in?returnTo` + token refresh in `src/proxy.ts`. Verdict: DELIBERATE (Logto).

### Group A — /bookings, /bookings/[booking_id], /passengers

- **/bookings: ManualInterventionActions not admin-gated** — Old: rendered only `{#if isAdmin}` (`argon/src/lib/components/entities/Bookings/ManualInterventionActions.svelte:18,61`). New: `booking-card.tsx:111-113` renders it for any viewer when status is RequireManualIntervention; `admin-actions.tsx:75-188` has no role check. A customer with an RMI booking sees "Cancel (Refund)", "Revert to pending", "Complete & Charge / No Charge" (with PDF upload). Only zinc's role checks stand in the way. Verdict: BUG.
- **/bookings: non-admin userId forced** — Old: URL `userId` trusted (inventory §1 row /bookings, §2 line 68). New: overwritten + redirect `src/app/bookings/page.tsx:23-24`. Verdict: DELIBERATE (stricter gating, same outcome for honest users).
- **/bookings: debounced text filters (300 ms)** — Old: `triggerSearch` per input event (inventory §2 /bookings). New: `list-filters.tsx:19,66`. Verdict: DELIBERATE (UX/perf, behaviour preserved).
- **/bookings: wallet balance header moved** — Old: `argon/src/routes/bookings/+page.svelte:326`. New: global shell chip `src/components/shell/nav-model.ts:81`. Verdict: DELIBERATE (shell redesign, NEXTJS-PLAN shell row "Sticky top bar with balance chip").
- **/bookings: release labels + time options server-side; empty params omitted; malformed params dropped** — New: `load.ts:28-61`, `list-query.ts:56-96`. Verdict: DELIBERATE (equivalent results).
- **/bookings/[booking_id]: admin Revert / manual-intervention actions added on detail** — Old: not on detail. New: `booking-detail.tsx:203-206` (admin-gated). Verdict: DELIBERATE (additive, gated).
- **/bookings/[booking_id]: stepper, 404/403 not-found state** — New: `booking-detail.tsx:31-74`, `[booking_id]/page.tsx:28-42`. Verdict: DELIBERATE (UI redesign).
- **/passengers: create gender default** — Old: "M" default (inventory §1 /passengers). New: blank, must pick, `passenger-form-dialog.tsx:110`. Verdict: DELIBERATE-looking (safer; avoids silently wrong gender on a non-refundable ticket) — confirm with owner.
- **/passengers: update/delete scope uses passenger owner** — Old: page `userId` filter (could be '' for admin). New: `passengers-view.tsx:131,166-167`. Verdict: DELIBERATE (fixes admin editing without a filter).
- **/passengers: search debounced + URL-encoded; form not blanked on error; non-admin userId forced** — New: `passengers-view.tsx:62,90`, `passengers-query.ts:2-8`, `passenger-form-dialog.tsx:163-167`, `passengers/page.tsx:24-25`. Verdict: DELIBERATE (improvements).

### Group B — Money (wallets / deposit / withdrawals / transactions)

- **/wallets/deposit: Airwallex env not configurable** — Old: `env:'prod'` hard-coded (argon `deposit/+page.svelte:40,152`). New: `env:'demo'` hard-coded (`fm/deposit-view.tsx:39,85`); plan §4 B says `NEXT_PUBLIC_AIRWALLEX_ENV` defaulting to `demo`; grep `AIRWALLEX` in `src/` and `.env.example` → no hits. Verdict: BUG (Low) — safe today (sandbox only), but there is no switch for launch.
- **/wallets/deposit: Lottie / toasts** — Lottie → icons, error toasts → inline alerts, fees fetched server-side. Verdict: DELIBERATE (plan §5.7, redesign).
- **/wallets/deposit: "Balance after top-up" ignores deposit fee** — New `fm/deposit-view.tsx:133` shows `usable + amount` while also showing a fee line (`:138-141`). Old had no such line. Verdict: BUG (Low) if the deposit fee is deducted from the credited amount; otherwise fine. Needs a check with zinc.
- **/wallets/[wallet_id], /withdrawals/[id], /transactions/[id]: sign-in returnTo loses the detail path** — Old: Descope sign-in on the same page. New: `requireViewer('/wallets')` / `('/withdrawals')` / `('/transactions')` (each detail `page.tsx:6`). For `/wallets/[id]` a non-admin lands on admin-only `/wallets` → 404. Verdict: BUG.
- **/withdrawals/[id]: RMI alert hidden from non-admins** — Old: alert title, description, attempts, confirmation and slice-error lines for every viewer; actions admin-only (argon `Withdrawal.svelte:173-196`). New: whole alert behind `rmi && admin` (`fm/withdrawals-view.tsx:306`). Verdict: BUG (Low) — the owner of the withdrawal loses the "needs manual intervention" explanation.
- **/withdrawals list: Completed title shows net** — `fm/withdrawals-view.tsx:50-52` vs old gross (`routes/withdrawals/+page.svelte:356,359`). Verdict: DELIBERATE-ish (UI: gross/net shown below); flag to owner.
- **/withdrawals, /transactions: non-admin `userId` forced server-side** — stricter than old. Verdict: DELIBERATE (security improvement).
- **/withdrawals/[id], /wallets/[id]: user links admin-only** — consistent with plan §4 (/users admin-only). Verdict: DELIBERATE.
- **/withdrawals: export through `/api/zinc` + 401 → `/sign-in`** — Verdict: DELIBERATE (plan §5.1).
- **/transactions, /wallets: debounce + native date inputs** — Verdict: DELIBERATE (UI; behaviour kept).
- **Mutations: toast + invalidateAll → inline error + `router.refresh()`** — Verdict: DELIBERATE (plan §4 rule).

### Group C — Admin ops (/users, /users/[user_id], /discounts, /costs, /fees)

- **/users/[user_id]: server gate added** — Old: no `+page.server.ts`; any signed-in user could load it, admin cards hidden client-side (inventory §1). New: `requireAdmin` (`src/app/users/[user_id]/page.tsx:18`). Verdict: DELIBERATE — plan §4 C note.
- **/users/[user_id]: wallet admin actions not inline** — Old: `Wallet.svelte` footer had AdminIn/AdminOut/Promo dialogs plus a "Deposit" button (`Wallets/Wallet.svelte:30-33,60-69`). New: balances plus "Manage wallet" link to `/wallets/{id}` (`user-detail.tsx:140-145`), where the admin dialogs live (`features/money/wallet-view.tsx:57-60`). Verdict: DELIBERATE (UI redesign; reachable in one tap). Argon's Deposit button sent to the _admin's own_ deposit flow, so dropping it removes a confusing link.
- **/users, /discounts: debounced search** — Old: `goto` on every keystroke (`routes/users/+page.svelte:58`, `routes/discounts/+page.svelte:48`). New: 300 ms debounce + `router.replace` (`users-view.tsx:23`, `discounts-view.tsx:338`). Verdict: DELIBERATE (same URL contract, fewer server renders).
- **/discounts: URL omits empty params** — Old: always `?discountType=&matchMode=&disabled=&search=` (`+page.svelte:93`). New: only non-empty (`logic.ts:62-70`). Verdict: DELIBERATE (the loader reads both the same way).
- **/discounts: stricter amount validation** — Old: `z.coerce.number().min(0)` ('' → 0 passes; Percentage >100 passes). New: '' rejected, Percentage >100 → `percentRange` (`logic.ts:202-216`). Verdict: DELIBERATE (safety tightening, not a regression).
- **/fees: server-side reads** — Old: `onMount` client fetch per type. New: `loadFees` on the server (`AO/fees/load.ts:23`). Verdict: DELIBERATE — §5 #1.
- **/users/[user_id]: 404 handling** — Old: in-page `userNotFound` message. New: Next `notFound()` (`page.tsx:20`). Verdict: DELIBERATE (same outcome: a not-found page).

### Group D — Insights (/stats, /analysis, /pnl, /partners, /partners/invoices)

- **/partners, /partners/invoices: owner nav link no longer needs admin.** Old: the owner links sat inside the admin block, so they needed admin AND owner (inventory §3, `account.svelte` ~line 101). New: `owner: owner ? [...]` is independent of `admin` (`src/components/shell/nav-model.ts:105-110`), while both pages still call `requireAdmin` first (`src/app/partners/page.tsx:9`, `src/app/partners/invoices/page.tsx:15`). An owner without admin sees two links that both 404. Verdict: BUG (Low). The server gate is correct and nothing leaks.
- **/partners/invoices: re-auth path.** Old: `ctx()` pre-checked `expired(token)`, and both that and a 401 called `signIn("descope")` (inventory §2 /partners/invoices). New: no client-side expiry pre-check. The proxy refreshes the token through Logto `getAccessToken`, or forwards without a bearer, and then 401 → `/sign-in?returnTo=` (server `load.ts:22-24`, client `use-invoices.ts:55-61`). Verdict: DELIBERATE (Logto plus server-side token).
- **/partners/invoices, /partners, /pnl: data loads on the server instead of in `onMount`.** Results are the same, and failures still render per section. Verdict: DELIBERATE (Next.js port).
- **/pnl: empty months not muted.** Old: rows with all-zero activity got `text-muted-foreground/60` (`pnl/+page.svelte:208-216,488,748`). New: no equivalent (grep `RowEmpty` in `src/features/insights`: none). Verdict: BUG (Low, cosmetic).
- **/pnl: number formatting tweaks.** The profit % has no explicit `+` sign. The detail gateway rate uses 1dp instead of 2dp, and shows `0%` instead of "—" when deposits are 0 (`pnl-view.tsx:58-59,317` vs old `+page.svelte:198-206,568`). Verdict: DELIBERATE (UI redesign; the values are the same).
- **/partners: history-gate note added and exact-day URL params added.** Verdict: DELIBERATE (additive).
- **/stats: milestone manager not wrapped in a client `isAdmin` check.** The page is admin-only anyway. Verdict: DELIBERATE.

## 4. Gaps that look like bugs (ranked)

Deduplicated across groups. The lead spot-checked every `file:line` below against the worktree. Paths are relative to this repo.

### High

1. **`/bookings`: the manual-intervention money actions are not admin-gated on the list.**
   - **Status: FIXED** (`booking-card.tsx` now gates the actions on `actor.isAdmin`, like the detail page).
   - Problem: for a booking in `RequireManualIntervention`, _any_ viewer (including the booking's owner) gets "Cancel (Refund)", "Revert to pending" and "Complete & Charge / No Charge" (with PDF upload). Only zinc's role checks stop them.
   - Fix: at `src/features/trips/booking-card.tsx:111`, change `b.status === 'RequireManualIntervention' ?` to `b.status === 'RequireManualIntervention' && actor.isAdmin ?`. The detail page already does this (`src/features/trips/booking-detail.tsx:204`), and `admin-actions.tsx` itself has no role check.
   - Evidence: old `src/lib/components/entities/Bookings/ManualInterventionActions.svelte:61` wraps everything in `{#if isAdmin}`.

### Medium

2. **`/wallets/[wallet_id]`: sign-in sends the user to the wrong page.**
   - **Status: FIXED** (the page awaits `params` first and returns to `/wallets/<id>`).
   - Problem: `requireViewer('/wallets')` makes a signed-out user land on `/wallets` after sign-in. That page is admin-only, so a normal user gets a 404 when they open their own wallet link.
   - Fix: at `src/app/wallets/[wallet_id]/page.tsx:6`, await `params` first and pass `` `/wallets/${encodeURIComponent(wallet_id)}` ``. `/bookings/[booking_id]/page.tsx:20` already does this.
3. **Global shell: signed-out visitors can't change language or theme.**
   - **Status: FIXED** (new `PreferencesMenu` popover next to "Sign in": language + theme).
   - Problem: `LanguagePicker` / `ThemePicker` live only in `AccountMenu`, which renders only when signed in. A visitor on `/`, `/terms`, `/privacy` or `/policy` can't switch to zh/ms or change the theme. Old argon always had both in the header (inventory §3).
   - Fix: at `src/components/shell/site-header.tsx:45-51`, render the pickers in the anonymous branch too.

### Low

4. **Owner nav links show for an owner who isn't an admin.**
   - **Status: FIXED** (`owner: admin && owner`).
   - Problem: both owner pages call `requireAdmin` first (`src/app/partners/page.tsx:9`, `src/app/partners/invoices/page.tsx:15`), so those links 404. Old argon nested the owner links inside the admin block.
   - Fix: at `src/components/shell/nav-model.ts:105`, change `owner: owner ?` to `owner: admin && owner ?`.
5. **Sign-in `returnTo` drops the id or the filters.**
   - **Status: PARTLY FIXED.** The withdrawal and transaction detail pages now return to their own id. The two list pages still drop their filters after sign-in (low impact: filters are not sensitive).
   - Problem: the detail pages use a fixed list path, so after sign-in the user lands on the list page instead of the record:
     - `src/app/withdrawals/[withdrawal_id]/page.tsx:6`
     - `src/app/transactions/[transaction_id]/page.tsx:6`
   - The list pages `src/app/withdrawals/page.tsx:7` and `src/app/transactions/page.tsx:7` drop their query string.
   - Compare `src/app/bookings/page.tsx:20`, which keeps it.
6. **`/withdrawals/[withdrawal_id]`: the user can't see the "needs manual intervention" alert on their own withdrawal.**
   - **Status: OPEN, deliberate-looking.** The alert text is written for staff ("choose an action"). Showing owners a user-facing version needs new copy: owner decision.
   - Problem: the whole alert (description, attempts, slice errors) is behind `rmi && admin` at `src/features/money/withdrawals-view.tsx:306`. Old argon showed the alert to everyone and kept only the actions admin-only (`Withdrawal.svelte:173-196`).
   - Fix: render the alert for everyone and gate only the actions.
7. **Header "Sign in" has no `returnTo`, so signing in always lands on `/`.**
   - **Status: OPEN.** The landing and the guarded pages already send their own `returnTo`, so only the header button lands on `/`.
   - Fix: at `src/components/shell/site-header.tsx:49` (a plain `<a href="/sign-in">`), add `?returnTo=<current path>` with a small client wrapper using `usePathname`.
8. **Footer has no support contact or social links.**
   - **Status: OPEN, needs the owner.** No SnatcherSeal contact details exist yet.
   - Problem: the BunnyBooker WhatsApp/Telegram/email/phone, socials and address were removed, and nothing replaces them. `src/components/shell/site-footer.tsx` has only the 3 legal links (`:11,14,17`). Neither plan §5 nor §7 mentions it.
   - **Needs owner input:** SnatcherSeal contact details (add them to `src/lib/brand.ts`).
9. **`/wallets/deposit`: the Airwallex env is hard-coded `'demo'`.**
   - **Status: OPEN, safe.** Sandbox only today; the env switch belongs with the Airwallex go-live work.
   - Problem: `src/features/money/deposit-view.tsx:39,85` hard-code it, but plan §4 B says `NEXT_PUBLIC_AIRWALLEX_ENV` with `demo` as the default. `rg AIRWALLEX src .env.example` finds nothing.
   - Safe today (sandbox only), but there is no switch for launch.
10. **`/wallets/deposit`: the "Balance after top-up" preview ignores the deposit fee.**

- **Status: OPEN, owner question:** does zinc net the fee from the credit or charge it on top? The answer decides whether the line is right. - Problem: it shows `wallet.usable + n` (`src/features/money/deposit-view.tsx:133`) while the fee line just below it (`:136-141`) shows a non-zero fee. Old argon had no projected-balance line. - Fix: subtract the fee if zinc nets it from the credit, or drop the line.

11. **`/profile`: the permissions card is missing.**

- **Status: OPEN.** Needs the Logto API-resource permissions in the session. - Problem: `Session` (`src/lib/auth/session.ts:11-21`) has no `permissions` field, so the old card (`routes/profile/+page.svelte:183-191`) can't render. - Fix: add `permissions` from the Logto access token, and render it at `src/features/account/profile/profile-view.tsx`.

12. **`/pnl`: empty months are no longer muted.**

- **Status: OPEN, cosmetic.** - Problem: argon greyed out all-zero rows (`terminalRowEmpty`/`cashRowEmpty`, `routes/pnl/+page.svelte:208-216`). - Fix: at `src/features/insights/pnl/pnl-view.tsx:245` (Earned `DataTable`) and `:358` (Cash), port the helpers and pass a row class name.

13. **`/fees`: withdrawal settings may not re-seed after a successful save.**

- **Status: NOT A BUG (verified).** The remount key holds the server state and `router.refresh()` re-reads it after every save; the error path snaps the draft back. A save that changes nothing leaves nothing stale. - Problem: the draft is reset only on error (`src/features/admin-ops/fees/withdrawal-settings.tsx:47-54`). The remount key `card|mode|sweep` (`:121`) doesn't change if the re-read equals the old values, so unsaved local edits can survive. Argon always re-seeded from the re-read. This is a rare race.

### Doc fix (not code)

- **`docs/NEXTJS-PLAN.md` §5 item 6 is stale.** It says the error*info endpoints were dropped, but they are ported (`src/app/api/v1/error_info/`). Only argon's own error-portal `type` URLs for \_local* errors were dropped (`src/lib/api/problem.ts:32` uses `type: 'local'`). See §6.
- **The §2 table row for `/api/v1/error_info*` says "dropped" too.**

### Owner to confirm (deliberate-looking, not bugs)

- **`/passengers` create:** gender no longer defaults to "M"; the user must pick one (`src/features/trips/passenger-form-dialog.tsx:110,122`).
- **`/withdrawals` list:** the title of a Completed withdrawal shows the **net** amount, where old showed gross (`src/features/money/withdrawals-view.tsx:50-52`); gross and net are both shown below it.
- **Landing:** reviews and BunnyBooker claims (success rate, money-back, 24/7) are off until the owner sets the flags in `src/features/account/landing/claims.ts`.

## 5. Vitest suites: old vs new

Old: 26 files / 539 `it(` (inventory §5). New: 65 files. All 25 old pure-logic suites listed below were ported with the **same `it(` count** (counted with `rg -c '\b(it|test)(\.each[^(]*)?\('` in both trees):

| old test file                                          | #   | new equivalent                                                                               | #   |
| ------------------------------------------------------ | --- | -------------------------------------------------------------------------------------------- | --- |
| `src/lib/api/cost.test.ts`                             | 5   | `src/lib/api/cost.test.ts`                                                                   | 5   |
| `src/lib/components/complex/history-gate-note.test.ts` | 3   | `src/features/insights/history-gate-note.test.ts`                                            | 3   |
| `.../Costs/ktmb-fx.test.ts`                            | 7   | `src/features/insights/analysis/ktmb-fx.test.ts`                                             | 7   |
| `.../Costs/lead-time.test.ts`                          | 2   | merged into `src/features/admin-ops/shared/times.test.ts` (`describe('lead time')`, 2 cases) | 2   |
| `.../Costs/priority-policies.test.ts`                  | 4   | `src/features/admin-ops/costs/priority-policies.test.ts`                                     | 4   |
| `.../Costs/priority-targets.test.ts`                   | 11  | `src/features/admin-ops/costs/priority-targets.test.ts`                                      | 11  |
| `.../Wallets/transfer.test.ts`                         | 2   | `src/features/money/transfer.test.ts` (rewritten for next-intl)                              | 2   |
| `.../Withdrawals/withdrawal-export.test.ts`            | 29  | `src/features/money/withdrawal-export.test.ts`                                               | 29  |
| `.../Withdrawals/withdrawal-list.test.ts`              | 26  | `src/features/money/withdrawal-list.test.ts`                                                 | 26  |
| `.../Withdrawals/withdrawal.test.ts`                   | 55  | `src/features/money/withdrawal.test.ts` (rewritten for next-intl)                            | 55  |
| `src/lib/i18n/format.test.ts`                          | 15  | `src/lib/i18n/format.test.ts`                                                                | 15  |
| `src/lib/i18n/resolve.test.ts`                         | 13  | `src/lib/i18n/resolve.test.ts`                                                               | 13  |
| `src/lib/ktmb_check.test.ts`                           | 16  | `src/lib/ktmb_check.test.ts`                                                                 | 16  |
| `src/lib/pnl/terminal.test.ts`                         | 13  | `src/features/insights/pnl/terminal.test.ts`                                                 | 13  |
| `src/lib/release.test.ts`                              | 18  | `src/lib/release.test.ts`                                                                    | 18  |
| `src/lib/stats/prediction.test.ts`                     | 25  | `src/lib/stats/prediction.test.ts`                                                           | 25  |
| `src/lib/time/singapore.test.ts`                       | 5   | `src/lib/time/singapore.test.ts`                                                             | 5   |
| `src/routes/analysis/analysis.test.ts`                 | 53  | `src/features/insights/analysis/analysis.test.ts`                                            | 53  |
| `src/routes/partners/invoices/invoice-api.test.ts`     | 22  | `src/features/insights/invoices/invoice-api.test.ts`                                         | 22  |
| `src/routes/partners/invoices/invoices.test.ts`        | 90  | `src/features/insights/invoices/invoices.test.ts`                                            | 90  |
| `src/routes/partners/partners.test.ts`                 | 23  | `src/features/insights/partners/partners.test.ts`                                            | 23  |
| `src/routes/pnl/pnl.test.ts`                           | 58  | `src/features/insights/pnl/pnl.test.ts`                                                      | 58  |
| `src/routes/schedules/typing.test.ts`                  | 6   | `src/features/schedules/typing.test.ts`                                                      | 6   |
| `src/routes/stats/stats.test.ts`                       | 13  | `src/features/insights/stats/stats.test.ts`                                                  | 13  |
| `src/routes/stats/travel-stats.test.ts`                | 14  | `src/features/insights/stats/travel-stats.test.ts`                                           | 14  |
| `src/routes/users/[user_id]/wipe.test.ts`              | 8   | `src/features/admin-ops/users/wipe.test.ts`                                                  | 8   |

**Old test files with no ported equivalent:**

- `src/lib/server/owner-guard.test.ts` (3 cases: `guardOwner` throws 404 without the owner role or without a session).
  - Its replacement is `requireOwner` / `requireAdmin` in `src/lib/auth/viewer.ts:91-102`, and **no test covers it**.
  - `rg -ln 'requireOwner|requireAdmin' src --glob '*.test.ts'` → none. `src/lib/auth/roles.test.ts` covers only the `isAdmin`/`isOwner` helpers.
  - Suggest a `viewer.test.ts` that mocks `getViewer` and asserts `notFound()` for non-owner, non-admin and anonymous (anonymous → redirect).

**New-only suites** (no old equivalent; new logic):

- account: landing dates/timetable, legal model, profile email-notifications, register username
- admin-ops: base-cost, policy-form, discounts logic/status, fees add-form/fee, shared matchers, users ids/query
- insights: invoices manual-draft/proxy, query, stats/query
- money: fee, load
- purchase: schema, submit
- schedules: date-strip, query, queue
- trips: fee, list-query, queue, status
- lib: api/problem, auth return-to/roles/sync, i18n catalog/catalog-icu
- shell: nav-active
- error_info

Playwright: old `tests/i18n.spec.ts` (24) + `tests/footer.spec.ts` (1). The footer spec covered support windows, which no longer exist (bug #8). New e2e specs are per group under `tests/e2e/`; they were not compared case by case in this audit.

## 6. Error portal / `error_info` endpoints

- **zinc problem `type` URL:**
  - Format: `{scheme}://{host}/docs/{landscape}/{platform}/{service}/{module}/{version}/{id}`, built in zinc `App/StartUp/Services/ProblemDetailsService.cs:24-28` when `ErrorPortal.Enabled`.
  - `App/Config/settings.yaml:64-68` sets `ErrorPortal: {Enabled: true, Scheme: http, Host: localhost:3000}`, and no landscape file overrides it.
  - So today every zinc problem `type` points at `http://localhost:3000/docs/...`.
- **Neither old nor new argon serves `/docs`.**
  - Both serve only `GET /api/v1/error_info` (a list of local error ids) and `GET /api/v1/error_info/[slug]` (`{id, version, schema, title}`; 404 `{message}` for an unknown slug). This is a data feed for an **external** error portal.
  - New: `src/app/api/v1/error_info/route.ts` and `[slug]/route.ts` (ported by the lead; `error_info.test.ts`, 10 cases).
  - **Same 6 ids:** email_not_verified, local_exception_error, local_string_error, local_unknown_error, unauthenticated, unauthorized.
  - **Same shape, and `schema.json` is identical** after `jq -S`.
  - **Fixed:** the old minification bug (schema looked up by constructor name) is gone; the new code uses an explicit `schemaKey`.
- **Implication for the owner:** the `type` links zinc returns go nowhere unless an error portal is deployed and `ErrorPortal.Host` is set per landscape. That is a zinc settings decision; argon only feeds the portal.
