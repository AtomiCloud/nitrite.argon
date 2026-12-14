# CLAUDE.md

SnatcherSeal web app (platform code `nitrite`, repo name `argon`): Next.js 16 App Router + TypeScript strict, Tailwind v4 + shadcn/ui,
self-hosted Logto auth, zinc API. Rebuilt from SvelteKit; the plan, page groups and design direction are in
`docs/NEXTJS-PLAN.md`, and the full behaviour contract of the old app is `docs/ARGON-INVENTORY.md`.

## Commands (run inside the nix/direnv shell: `direnv exec . <cmd>`)

- `task setup` — `pnpm install` + create `.env.local` from `.env.example` (never overwrites)
- `task dev` — dev server on :3000 against real zinc + Logto
- `task dev:mock` — dev server against `tests/mock-zinc` with a fake signed-in user (`ROLES=admin,owner` optional)
- `task check` — `pnpm typecheck && pnpm lint && pnpm test:unit`
- `pnpm test:e2e` — Playwright e2e + screenshots to `docs/screens` (on Nix: `PW_CHROMIUM_PATH=$(command -v google-chrome)`)
- `pnpm build` / `task docker` — standalone build / container image
- `task add -- <component>` — add a shadcn/ui component
- `task sdk-gen` — regenerate `src/lib/api/core` from zinc's Swagger (re-apply the HAND-ADDED fields after)

## Layout

- `src/app/**` routes. Every signed-in page calls `requireViewer()` / `requireAdmin()` / `requireOwner()` from
  `src/lib/auth/viewer.ts` at the top (layouts do not re-run on client navigation).
- `src/features/<area>/**` page logic: `load.ts` (server-only, `zincApi` + `callApi`) and client views.
- `src/lib/api/` generated zinc client (`core/`), `server.ts` (server client with bearer), `browser.ts` (client →
  `/api/zinc` proxy), `problem.ts` (`callApi` → `ApiResult`, RFC 7807).
- `src/lib/auth/` Logto config, session, roles (`roles` claim), user sync, viewer guards.
- `src/lib/{time,release,stats,i18n,api/cost}` pure libs ported 1:1 from argon with their tests.
- `src/i18n/` next-intl wiring; catalogs in `src/lib/i18n/locales` (shared) + `src/features/<group>/messages` (per group).
  Product name: `src/lib/brand.ts`; catalogs use the `__BRAND__` token.
- `src/components/{ui,shell,data}` shadcn primitives, app shell, shared list/table blocks.

## Rules

- Never put zinc/Logto tokens in client code; client calls go through `browserApi()`.
- Booking rules: Singapore time, 3h cutoff, pre-orders for unreleased KTMB dates stay bookable (label only).
- en/zh/ms must have the same keys (unit test enforces it).
- No Python. Use bun/shell for scripts.
