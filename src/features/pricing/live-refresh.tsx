'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { LIVE_PRICING_REFRESH_MS } from '@/lib/api/cost';

/**
 * Lead-time policies and discounts change while a page is open. Re-render the
 * server data on a bounded interval and when the tab regains focus; never
 * poll a hidden tab or overlap refreshes (argon LivePricingRefresh).
 * router.refresh() keeps client state (form input, open dialogs) intact.
 */
export function LivePricingRefresh({ intervalMs = LIVE_PRICING_REFRESH_MS }: { intervalMs?: number }) {
  const router = useRouter();
  const last = useRef(0);

  useEffect(() => {
    const refresh = () => {
      if (document.hidden) return;
      // Focus + visibilitychange fire together; one refresh is enough.
      const now = Date.now();
      if (now - last.current < 2_000) return;
      last.current = now;
      router.refresh();
    };
    const timer = window.setInterval(refresh, intervalMs);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router, intervalMs]);

  return null;
}
