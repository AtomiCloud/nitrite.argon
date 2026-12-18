# SnatcherSeal launch checklist

**Launch first; fill these in as we go.**

- Each item is one simple change in one place, so nothing here blocks building.
- Tick an item when it is done.
- "Where" is the file or setting to change.

## A. Brand and contact details (simple edits)

| #   | What                                                          | Where                                                                                      | Now                                |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------- |
| A1  | Real domain + site URL                                        | zinc `App/Config/settings.yaml` → `Brand.Domain`, `Brand.SiteUrl`; site env `APP_BASE_URL` | `snatcherseal.example` placeholder |
| A2  | Support email                                                 | zinc `Brand.SupportEmail`                                                                  | placeholder                        |
| A3  | Sender email + name for emails (must be a verified sender)    | zinc `Brand.SenderEmail`, `Brand.SenderName`, `Smtp.FromEmail`                             | placeholder                        |
| A4  | Logo                                                          | zinc `Brand.LogoUrl` (hosted PNG); site `public/` icons                                    | placeholder SVG                    |
| A5  | Telegram / WhatsApp links                                     | zinc `Brand.TelegramUrl`, `Brand.WhatsAppUrl`                                              | placeholder                        |
| A6  | Support contact in the site footer                            | site footer (shell); no contact shown yet                                                  | none                               |
| A7  | Invoice legal entity: name, UEN, address                      | zinc `Brand.LegalEntity*`                                                                  | placeholder                        |
| A8  | Data Protection Officer contact (name, address, email, phone) | site `src/features/account/legal/contact.ts`                                               | "To be provided"                   |
| A9  | Logto sign-in page branding (logo, colours, app name)         | Logto admin console → Sign-in experience                                                   | Logto default                      |
| A10 | Analytics (optional)                                          | site env `NEXT_PUBLIC_FATHOM_SITE_ID`                                                      | off                                |

## B. Words and claims (owner to confirm)

| #   | What                                                         | Where                                                             | Now                                             |
| --- | ------------------------------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------- |
| B1  | Home page claims: money-back, success %, 24/7, reviews       | site `src/features/account/landing/claims.ts` (flags)             | all OFF                                         |
| B2  | Same claims inside emails ("Why travellers choose …" banner) | zinc email templates `App/Templates/Email/emails`                 | still shown; review                             |
| B3  | Legal text still BunnyBooker's (COVID clauses, old examples) | site catalogs `legal.*` in `src/lib/i18n/locales/{en,ms,zh}.json` | text fixed (privacy PR); DPO contact still open |
| B4  | Privacy effective date                                       | site catalogs `legal.privacy.effectiveDate` / `lastUpdated`       | **18/12/2026** (set)                            |
| B5  | Fees in the terms must match the fees you set (see C3)       | site catalogs `legal.*`                                           | terms say withdrawal **4%**                     |

## C. Money (needs accounts)

| #   | What                                                   | Where                                                                               | Now                                                                      |
| --- | ------------------------------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| C1  | New Airwallex account: API keys + webhook secret       | zinc secrets (`Payment.Airwallex.*`), new Infisical project                         | not set                                                                  |
| C2  | Switch the site's Airwallex checkout from test to live | site `src/features/money/deposit-view.tsx` (`env: 'demo'`, should become a setting) | hard-coded `demo`                                                        |
| C3  | Fees: withdrawal, deposit, termination                 | SnatcherSeal admin → **Fees** page (new database starts with **no fees**)           | none set. BunnyBooker today: withdrawal 4%; termination 50% capped at $5 |
| C4  | Ticket prices and discounts                            | admin → Costs / Discounts                                                           | none set                                                                 |

## D. Infrastructure (owner sets up EKS)

| #   | What                                                                                  | Where                                                                              |
| --- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| D1  | EKS cluster, namespace `nitrite`                                                      | owner                                                                              |
| D2  | Self-hosted Logto on EKS                                                              | `aldehyde.lithium` chart; see zinc `docs/LOGTO.md`                                 |
| D3  | New Infisical projects + secrets per service (`NITRITE_*`)                            | TODO comments in each repo's Taskfile / `.infisical.json`                          |
| D4  | Turn on GitHub Actions and publish `ghcr.io/atomicloud/nitrite.*` images              | each repo's settings; then `helm dependency update` for the tin/helium root charts |
| D5  | DNS + TLS for the domain (A1)                                                         | owner                                                                              |
| D6  | KTMB account credentials for the robot (same account as BunnyBooker)                  | tin secrets                                                                        |
| D7  | Error-docs portal host (zinc error links point to `/docs/...`; nothing serves it yet) | zinc `ErrorPortal` setting; optional                                               |
