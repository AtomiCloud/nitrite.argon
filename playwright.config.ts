import { defineConfig, devices } from '@playwright/test';

/**
 * E2E + screenshots against `next dev` with AUTH_MOCK=1 (fake signed-in
 * viewer) and the mock zinc server (tests/mock-zinc). No Logto, no real zinc,
 * no money. Ports are separate from the normal dev ones.
 */
const APP_PORT = Number(process.env.PW_APP_PORT ?? 3100);
const ZINC_PORT = Number(process.env.PW_ZINC_PORT ?? 9102);
const roles = process.env.AUTH_MOCK_ROLES ?? '';

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  globalTeardown: './tests/e2e/global-teardown.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: 'retain-on-failure',
    locale: 'en-SG',
    timezoneId: 'Asia/Singapore',
    // Motion is decorative (src/app/motion.css): tests and screenshots run with it off.
    contextOptions: { reducedMotion: 'reduce' },
    // Hosts without Playwright's system libs (e.g. Nix): point at a local
    // Chrome/Chromium, e.g. PW_CHROMIUM_PATH=$(command -v google-chrome).
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /screens\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testIgnore: /screens\.spec/ },
    { name: 'screens', use: { ...devices['Desktop Chrome'] }, testMatch: /screens\.spec/ },
  ],
  webServer: [
    {
      command: 'node tests/mock-zinc/server.mjs',
      port: ZINC_PORT,
      env: { PORT: String(ZINC_PORT), AUTH_MOCK_ROLES: roles },
      reuseExistingServer: false,
    },
    {
      command: `pnpm exec next dev --port ${APP_PORT}`,
      port: APP_PORT,
      timeout: 120_000,
      env: {
        AUTH_MOCK: '1',
        ERROR_PORTAL_URL: 'https://errors.atomi.cloud',
        LANDSCAPE: 'lapras',
        AUTH_MOCK_ROLES: roles,
        ZINC_API_URL: `http://localhost:${ZINC_PORT}`,
        APP_BASE_URL: `http://localhost:${APP_PORT}`,
        // card page: the test form instead of the real Airwallex element; mock zinc stands in for the fake Airwallex
        AIRWALLEX_ENV: 'fake',
        FAKE_AIRWALLEX_URL: `http://localhost:${ZINC_PORT}`,
      },
      reuseExistingServer: false,
    },
  ],
});
