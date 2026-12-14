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
 * Local dev/test only: a fake signed-in viewer so pages render against the
 * mock zinc server without a Logto instance. `NODE_ENV` is inlined at build
 * time, so a production bundle can never enable it.
 */
export function authMockEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.AUTH_MOCK === '1';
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
    if (nodeEnv === 'production') throw new Error('AIRWALLEX_ENV=fake is not allowed in a production build.');
    return 'fake';
  }
  throw new Error(`Invalid AIRWALLEX_ENV "${value}". Use demo, prod or fake.`);
}

export function airwallexEnv(): AirwallexEnv {
  return parseAirwallexEnv(process.env.AIRWALLEX_ENV);
}

/** Base URL of the local fake Airwallex (only used when AIRWALLEX_ENV=fake). */
export function fakeAirwallexUrl(): string {
  return (process.env.FAKE_AIRWALLEX_URL ?? 'http://localhost:9988').replace(/\/+$/, '');
}
