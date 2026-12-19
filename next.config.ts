import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  // Self-contained server bundle for the k8s image (see Dockerfile).
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  typedRoutes: false,
  devIndicators: false,
  // Inlined at build time: '1' only in a performance-gate build (PERF_BUILD=1, scripts/perf), '' in every other
  // build, so the Docker image can never switch mock auth on at runtime (see perfBuild in src/lib/env.server.ts).
  env: { ARGON_PERF_BUILD: process.env.PERF_BUILD === '1' ? '1' : '' },
  // /_next/static is already immutable (content-hashed). Everything else Next serves with max-age=0, so a returning
  // visitor re-asked for every picture and the favicon on every page: one slow round trip each on a phone network.
  async headers() {
    return [
      {
        // public/brand art: not content-hashed, so a short fresh window, then served from cache while it revalidates
        // in the background (a repainted file shows up within the hour; rename it to show at once)
        source: '/brand/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=2592000' }],
      },
      {
        // app/icon.png and app/apple-icon.png (the page links them with a content-hash query)
        source: '/:icon(icon.png|apple-icon.png)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
