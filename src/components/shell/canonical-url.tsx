'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Puts the canonical URL of the page on screen in the address bar, without a navigation: the page was already
 * rendered for it (no server redirect, so no blank hop on a slow network; Next keeps its router in step with
 * `history.replaceState`). Re-checked whenever the router's URL changes: pressing Book again lands on the bare URL
 * while Next reuses the same rendered page, so `href` alone would not change.
 */
export function CanonicalUrl({ href }: { href: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    if (window.location.pathname + window.location.search !== href) window.history.replaceState(null, '', href);
  }, [href, pathname, search]);
  return null;
}
