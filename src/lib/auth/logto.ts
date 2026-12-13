import 'server-only';
import { UserScope, type LogtoNextConfig } from '@logto/next';
import { serverEnv } from '@/lib/env.server';

/**
 * Self-hosted Logto (OIDC, "Traditional web" app). The access token is
 * requested for zinc's API resource; zinc validates issuer
 * `${LOGTO_ENDPOINT}/oidc` + audience LOGTO_API_RESOURCE and reads `roles`.
 */
export function logtoConfig(): LogtoNextConfig {
  const env = serverEnv();
  return {
    endpoint: env.LOGTO_ENDPOINT,
    appId: env.LOGTO_APP_ID,
    appSecret: env.LOGTO_APP_SECRET,
    baseUrl: env.APP_BASE_URL,
    cookieSecret: env.LOGTO_COOKIE_SECRET,
    cookieSecure: env.APP_BASE_URL.startsWith('https://'),
    resources: [env.LOGTO_API_RESOURCE],
    // Contract with zinc's Logto seed: openid profile email offline_access
    // (the SDK adds openid + offline_access). zinc needs no API scopes; the
    // resource is the tenant default so the access token is a JWT carrying
    // `roles`. LOGTO_API_SCOPES stays as an optional escape hatch (empty).
    scopes: [UserScope.Email, UserScope.Profile, ...env.LOGTO_API_SCOPES.split(/[\s,]+/).filter(Boolean)],
  };
}

export function apiResource(): string {
  return serverEnv().LOGTO_API_RESOURCE;
}

export const CALLBACK_PATH = '/callback';
