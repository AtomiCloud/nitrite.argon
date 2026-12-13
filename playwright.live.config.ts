import { defineConfig, devices } from '@playwright/test';

/**
 * Opt-in smoke test against a REAL local stack: `next start` on :3000 + local
 * Logto + local zinc (zinc repo: infra/local/logto). Read-only: signs in with
 * the seeded test user and opens pages; never buys anything.
 *
 *   set -a; . <zinc>/infra/local/logto/.env; set +a     # never commit these
 *   LOGTO_APP_ID=$LOGTO_WEB_APP_ID LOGTO_APP_SECRET=$LOGTO_WEB_APP_SECRET pnpm build && pnpm start &
 *   pnpm exec playwright test -c playwright.live.config.ts
 */
export default defineConfig({
  testDir: './tests/live',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.APP_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    timezoneId: 'Asia/Singapore',
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [{ name: 'live', use: { ...devices['Desktop Chrome'] } }],
});
