import { vi } from 'vitest';
import type { LogtoNextConfig } from '@logto/next';

/**
 * A stand-in Logto for unit tests that drive the real @logto SDK client: a session cookie built the way the SDK
 * builds it, and a fake `fetch` that plays Logto's discovery and token endpoints.
 *
 * The SDK keeps the whole session in one AES-GCM cookie: base64(ciphertext).base64(iv), key = sha256(secret)
 * (same format as @logto/node's wrapSession), so these helpers fail loudly if the SDK ever changes it.
 */
export const SECRET = 'x'.repeat(32);
export const APP_ID = 'app123';
export const ENDPOINT = 'https://auth.example';
export const RESOURCE = 'https://api.example';
export const COOKIE_NAME = `logto_${APP_ID}`;

export const logtoConfig: LogtoNextConfig = {
  endpoint: ENDPOINT,
  appId: APP_ID,
  appSecret: 'secret',
  baseUrl: 'https://site.example',
  cookieSecret: SECRET,
  cookieSecure: true,
  resources: [RESOURCE],
};

async function key(): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SECRET));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function seal(session: object): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(session));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), data);
  return `${Buffer.from(sealed).toString('base64')}.${Buffer.from(iv).toString('base64')}`;
}

export async function unseal(value: string): Promise<Record<string, string>> {
  const [ciphertext, iv] = decodeURIComponent(value).split('.');
  const clear = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: Buffer.from(iv, 'base64') },
    await key(),
    Buffer.from(ciphertext, 'base64'),
  );
  return JSON.parse(new TextDecoder().decode(clear));
}

export const nowSec = () => Math.floor(Date.now() / 1000);

/** An unsigned JWT with the given expiry: enough for code that only reads `exp`. */
export function jwtExpiringIn(seconds: number): string {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${part({ alg: 'none' })}.${part({ sub: 'u1', exp: nowSec() + seconds })}.sig`;
}

/** The `Cookie` request header of a signed-in browser whose access token expires in `expiresInSec` (negative = expired). */
export async function sessionCookieHeader(opts: {
  expiresInSec: number;
  refreshToken?: string;
  /** What the cached access token looks like (default: an opaque string); give a JWT to test expiry margins. */
  accessToken?: string;
}): Promise<string> {
  const session = {
    refreshToken: opts.refreshToken ?? 'rt-old',
    idToken: 'id-token',
    accessToken: JSON.stringify({
      [`@${RESOURCE}`]: { token: opts.accessToken ?? 'at-old', scope: '', expiresAt: nowSec() + opts.expiresInSec },
    }),
  };
  return `${COOKIE_NAME}=${encodeURIComponent(await seal(session))}`;
}

const discovery = {
  authorization_endpoint: `${ENDPOINT}/oidc/auth`,
  token_endpoint: `${ENDPOINT}/oidc/token`,
  userinfo_endpoint: `${ENDPOINT}/oidc/me`,
  end_session_endpoint: `${ENDPOINT}/oidc/session/end`,
  revocation_endpoint: `${ENDPOINT}/oidc/token/revocation`,
  jwks_uri: `${ENDPOINT}/oidc/jwks`,
  issuer: `${ENDPOINT}/oidc`,
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Logto's real OIDC error body: its own code/message plus the standard error/error_description. */
export const oidcError = (error: string, description: string, status: number) =>
  json(
    { code: `oidc.${error}`, message: `An OIDC error occurred: oidc.${error}.`, error, error_description: description },
    status,
  );

/** What Logto answers a refresh with: a new access token and the refresh token to keep using from now on. */
export const rotated = (refreshToken: string) =>
  json({ access_token: 'at-new', refresh_token: refreshToken, scope: '', expires_in: 3600 });

/** Install a fake Logto (discovery + a token endpoint answering `onToken`); records every token request body. */
export function fakeLogto(onToken: (body: URLSearchParams) => Response) {
  const tokenBodies: URLSearchParams[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.endsWith('/.well-known/openid-configuration')) return json(discovery);
    if (url === discovery.token_endpoint) {
      const body = new URLSearchParams(String(init?.body ?? (input instanceof Request ? await input.text() : '')));
      tokenBodies.push(body);
      return onToken(body);
    }
    throw new Error(`unexpected fetch ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { tokenBodies, fetchMock };
}
