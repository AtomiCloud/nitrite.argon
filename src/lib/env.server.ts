import 'server-only';
import { z } from 'zod';
import type { AirwallexEnv } from './env.shared';

export type { AirwallexEnv };

/**
 * Server env, validated lazily (on first use) so `next build` works without
 * secrets. Values come from .env.local locally and from the k8s Secret /
 * ConfigMap in-cluster. Never import this from a client component.
 */
const schema = z.object({
  APP_BASE_URL: z.url(),
  ZINC_API_URL: z.url(),
  LOGTO_ENDPOINT: z.url(),
  LOGTO_APP_ID: z.string().min(1),
  LOGTO_APP_SECRET: z.string().min(1),
  LOGTO_API_RESOURCE: z.string().min(1),
  LOGTO_COOKIE_SECRET: z.string().min(32, 'LOGTO_COOKIE_SECRET must be at least 32 characters'),
  /** zinc API permission scope(s), space or comma separated. */
  LOGTO_API_SCOPES: z.string().optional().default(''),
});

export type ServerEnv = z.infer<typeof schema>;

/** Parse the process env into an immutable settings object. Pure per call: no module-global cache. */
export function parseServerEnv(source: Readonly<Record<string, string | undefined>>): Readonly<ServerEnv> {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid server environment (${fields}). See .env.example.`);
  }
  return Object.freeze(parsed.data);
}

/**
 * Sign-in needs a Logto app. A cluster can start before Logto exists, and the env then carries EMPTY
 * LOGTO_APP_ID / LOGTO_APP_SECRET. That is not a configuration error: the site starts with sign-in
 * switched off (anonymous pages work, sign-in pages say so) instead of failing the env schema.
 * A value that is present but invalid (a short cookie secret, a bad URL) is still an error.
 */
export type SignInStatus = { enabled: true } | { enabled: false; missing: string[] };

const SIGN_IN_KEYS = ['LOGTO_APP_ID', 'LOGTO_APP_SECRET'] as const;

export function signInStatus(source: Readonly<Record<string, string | undefined>> = process.env): SignInStatus {
  const missing = SIGN_IN_KEYS.filter(k => (source[k] ?? '').trim() === '');
  return missing.length === 0 ? { enabled: true } : { enabled: false, missing };
}

// Next bundles each route and the instrumentation hook with its own copy of this module, so the flag
// lives on globalThis to make "once" mean once per process.
const NOTICE = Symbol.for('argon.signInDisabledLogged');
const notice = globalThis as { [NOTICE]?: boolean };

/** Test seam: forget that the disabled notice was already logged. */
export function resetSignInNotice(): void {
  notice[NOTICE] = false;
}

/**
 * Whether sign-in is available in this process. When it is not, says so in the log ONCE (variable names
 * only, never values). Mock auth counts as available.
 */
export function signInEnabled(source: Readonly<Record<string, string | undefined>> = process.env): boolean {
  if (source === process.env && authMockEnabled()) return true;
  const status = signInStatus(source);
  if (!status.enabled && !notice[NOTICE]) {
    notice[NOTICE] = true;
    console.warn(
      `Sign-in is disabled: ${status.missing.join(' and ')} ${status.missing.length > 1 ? 'are' : 'is'} empty. ` +
        'The site runs without sign-in until the Logto app is configured.',
    );
  }
  return status.enabled;
}

export function serverEnv(): Readonly<ServerEnv> {
  return parseServerEnv(process.env);
}

/** zinc base URL; the only setting mock mode still needs. */
export function zincApiUrl(): string {
  const url = process.env.ZINC_API_URL;
  if (!url) throw new Error('ZINC_API_URL is not set. See .env.example.');
  return url.replace(/\/+$/, '');
}

/**
 * A production bundle built ONLY for the local/CI performance gate (`PERF_BUILD=1 next build`, see next.config.ts
 * and scripts/perf). next.config inlines the value at build time, so the Docker image (built without it) carries the
 * literal `''` and nothing set at runtime can turn it on.
 */
export function perfBuild(): boolean {
  return process.env.ARGON_PERF_BUILD === '1';
}

/**
 * Local dev/test only: a fake signed-in viewer so pages render against the
 * mock zinc server without a Logto instance. `NODE_ENV` is inlined at build
 * time, so a production bundle can never enable it, except a perf-gate build (perfBuild above).
 */
export function authMockEnabled(): boolean {
  return (process.env.NODE_ENV !== 'production' || perfBuild()) && process.env.AUTH_MOCK === '1';
}

/**
 * Airwallex environment the card/deposit elements talk to. `demo` is the
 * sandbox, `prod` the live account, `fake` is the local fake Airwallex (zinc
 * scripts/fake-airwallex) for tests and never loads the real SDK. Unset means
 * `demo` (the sandbox), so a missing setting can never reach live money.
 * `fake` is refused in production builds, so a production site never shows the test form.
 */
export function parseAirwallexEnv(
  value: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): AirwallexEnv {
  const v = (value ?? '').trim().toLowerCase();
  if (v === '') return 'demo';
  if (v === 'demo' || v === 'prod') return v;
  if (v === 'fake') {
    if (nodeEnv === 'production' && !perfBuild())
      throw new Error('AIRWALLEX_ENV=fake is not allowed in a production build.');
    return 'fake';
  }
  throw new Error(`Invalid AIRWALLEX_ENV "${value}". Use demo, prod or fake.`);
}

export function airwallexEnv(): AirwallexEnv {
  return parseAirwallexEnv(process.env.AIRWALLEX_ENV);
}

/** A boolean setting: "1", "true", "yes" or "on" (any case) is on; anything else, or unset, is off. */
export function parseFlag(value: string | undefined): boolean {
  return ['1', 'true', 'yes', 'on'].includes((value ?? '').trim().toLowerCase());
}

/**
 * AUTO_ONBOARDING: a signed-in visitor who has no zinc profile gets one created for them (a username derived from
 * their Logto name or email) instead of being sent to the /register username step. OFF unless set.
 */
export function autoOnboardingEnv(source: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return parseFlag(source.AUTO_ONBOARDING);
}

/** Base URL of the local fake Airwallex (only used when AIRWALLEX_ENV=fake). */
export function fakeAirwallexUrl(): string {
  return (process.env.FAKE_AIRWALLEX_URL ?? 'http://localhost:9988').replace(/\/+$/, '');
}
