'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import {
  LOADING_BOUNDARY_ATTR,
  NAV_START_EVENT,
  navigationTarget,
  PROGRESS_FINISH_MS,
  PROGRESS_SAFETY_MS,
  trickle,
} from '@/lib/loading';

/**
 * The instant half of the loading feedback: the moment a link is pressed a bar starts across the top and the link
 * itself shows pending (`data-nav-pending`), long before the next page's placeholder (which waits ~300ms, src/lib/loading.ts) could.
 * The bar trickles while the route loads. It finishes when the page has SETTLED: the URL (path or search) changed and
 * no route loader (`data-loading-boundary`) is still on screen, so it covers the whole wait, skeleton included. A new
 * press restarts it, Back/Forward ends it, and a safety timer ends it if a navigation never lands. One listener on the
 * document covers every in-app <a>, so no link needs wiring; `startNavProgress()` covers router.push/replace.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [phase, setPhase] = useState<'idle' | 'running'>('idle');
  const [progress, setProgress] = useState(0);
  const running = useRef(false);
  const timers = useRef<{ trickle?: number; safety?: number; finish?: number }>({});
  const observer = useRef<MutationObserver | null>(null);

  function clearPending() {
    for (const el of document.querySelectorAll('[data-nav-pending]')) el.removeAttribute('data-nav-pending');
  }

  const loaderOnScreen = () => document.querySelector(`[${LOADING_BOUNDARY_ATTR}]`) !== null;

  function finish() {
    if (!running.current) return;
    running.current = false;
    observer.current?.disconnect();
    window.clearInterval(timers.current.trickle);
    window.clearTimeout(timers.current.safety);
    clearPending();
    setProgress(1);
    timers.current.finish = window.setTimeout(() => {
      setPhase('idle');
      setProgress(0);
    }, PROGRESS_FINISH_MS);
  }

  /** The URL landed: finish now, or once the route loader on screen has gone (the content has arrived). */
  function settle() {
    if (!running.current) return;
    if (!loaderOnScreen()) return finish();
    observer.current?.disconnect();
    observer.current = new MutationObserver(() => {
      if (!loaderOnScreen()) finish();
    });
    observer.current.observe(document.body, { childList: true, subtree: true });
  }

  function start(anchor?: Element | null) {
    observer.current?.disconnect();
    window.clearTimeout(timers.current.finish);
    window.clearInterval(timers.current.trickle);
    window.clearTimeout(timers.current.safety);
    clearPending();
    anchor?.setAttribute('data-nav-pending', '');
    running.current = true;
    setPhase('running');
    setProgress(0.12);
    timers.current.trickle = window.setInterval(() => setProgress(p => trickle(p)), 220);
    timers.current.safety = window.setTimeout(finish, PROGRESS_SAFETY_MS);
  }

  // the URL changed: the navigation landed (and the content follows once its loader goes)
  useEffect(() => {
    settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- settle only reads refs
  }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const anchor = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null;
      const like = anchor && { href: anchor.href, target: anchor.target, download: anchor.hasAttribute('download') };
      if (navigationTarget(e, like, new URL(window.location.href))) start(anchor);
    };
    const onStart = () => start();
    // Back/Forward is a navigation the user chose: it ends whatever the last press started
    const onPop = () => finish();
    document.addEventListener('click', onClick, true);
    window.addEventListener(NAV_START_EVENT, onStart);
    window.addEventListener('popstate', onPop);
    const t = timers.current;
    const o = observer;
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener(NAV_START_EVENT, onStart);
      window.removeEventListener('popstate', onPop);
      o.current?.disconnect();
      window.clearInterval(t.trickle);
      window.clearTimeout(t.safety);
      window.clearTimeout(t.finish);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start only touches refs and setters
  }, []);

  return (
    <div aria-hidden="true" data-testid="nav-progress" data-phase={phase} className="nav-progress">
      <div className="nav-progress-bar" style={{ transform: `scaleX(${progress})` }} />
    </div>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
