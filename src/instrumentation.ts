/**
 * Fail at start, not at the first error: the portal origin and landscape are
 * required to build argon's own Problem type addresses (no default host).
 * Mock/dev runs skip this; their env is set by the scripts and Playwright config.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return;
  const { parsePortalSettings } = await import('@/lib/api/edge-problem');
  parsePortalSettings(process.env);
  // say once at start when the Logto app is not configured yet
  const { signInEnabled } = await import('@/lib/env.server');
  signInEnabled();
}
