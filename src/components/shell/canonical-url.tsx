'use client';
import { useEffect } from 'react';

/**
 * Puts the canonical URL of the page on screen in the address bar, without a navigation: the page was already
 * rendered for it (no server redirect, so no blank hop on a slow network; Next keeps its router in step with
 * `history.replaceState`).
 */
export function CanonicalUrl({ href }: { href: string }) {
  useEffect(() => {
    if (window.location.pathname + window.location.search !== href) window.history.replaceState(null, '', href);
  }, [href]);
  return null;
}
