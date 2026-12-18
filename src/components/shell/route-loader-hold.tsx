'use client';
import { useEffect, useRef } from 'react';
import { LOADER_DELAY_MS, LOADER_MIN_MS } from '@/lib/loading';

const SEAL = '[data-testid="loading-seal"]';
/** the full-page seal (seal-loader.tsx) is a placeholder by itself */
const FULL = '[data-testid="seal-loader"]';

/**
 * The other half of the route-loader debounce (the first half is CSS: a placeholder shows only after ~300ms).
 * Once a page placeholder (a `loading.tsx` skeleton holding LoadingSeal, or the full-page SealLoader) has been on screen, it must stay at least
 * LOADER_MIN_MS so it never blinks on and straight off. React removes it the moment the page arrives, so when that
 * happens too early this puts the very same placeholder back for the rest of the minimum, in the same place, and keeps
 * the arrived page hidden underneath (`html[data-route-hold]`, loading.css). Nothing is drawn over the header or nav.
 * Lives in <main> (layout.tsx). Pure DOM: no re-render of the page.
 */
export function RouteLoaderHold() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const main = layer.current?.parentElement;
    if (!main || !layer.current) return;
    const host = layer.current;
    type Entry = { shownAt: number | null; box: { x: number; y: number; w: number } | null; timer: number };
    const tracked = new Map<Element, Entry>();
    const timers = new Set<number>();
    let holds = 0;

    const placeholders = (root: ParentNode) => [
      ...[...root.querySelectorAll(SEAL)].map(s => s.parentElement).filter((p): p is HTMLElement => !!p),
      ...root.querySelectorAll<HTMLElement>(FULL),
    ];

    const track = (root: HTMLElement) => {
      if (tracked.has(root) || host.contains(root)) return;
      const entry: Entry = { shownAt: null, box: null, timer: 0 };
      entry.timer = window.setTimeout(() => {
        if (!root.isConnected) return;
        const r = root.getBoundingClientRect();
        const m = main.getBoundingClientRect();
        entry.shownAt = performance.now();
        entry.box = { x: r.left - m.left, y: r.top - m.top, w: r.width };
      }, LOADER_DELAY_MS);
      tracked.set(root, entry);
    };

    const hold = (root: HTMLElement, box: NonNullable<Entry['box']>, ms: number) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = `position:absolute;left:${box.x}px;top:${box.y}px;width:${box.w}px`;
      wrap.append(root);
      host.append(wrap);
      holds += 1;
      document.documentElement.setAttribute('data-route-hold', '');
      const id = window.setTimeout(() => {
        timers.delete(id);
        wrap.remove();
        holds -= 1;
        if (holds === 0) document.documentElement.removeAttribute('data-route-hold');
      }, ms);
      timers.add(id);
    };

    const onRemoved = (node: Node) => {
      for (const [root, entry] of tracked) {
        if (node !== root && !node.contains(root)) continue;
        tracked.delete(root);
        window.clearTimeout(entry.timer);
        if (entry.shownAt == null || !entry.box) continue;
        const left = entry.shownAt + LOADER_MIN_MS - performance.now();
        if (left > 16 && root instanceof HTMLElement) hold(root, entry.box, left);
      }
    };

    for (const p of placeholders(main)) track(p);
    const mo = new MutationObserver(records => {
      for (const r of records) {
        if (host.contains(r.target)) continue;
        for (const n of r.removedNodes) if (n instanceof Element) onRemoved(n);
        for (const n of r.addedNodes) {
          if (!(n instanceof Element)) continue;
          if (n.matches(SEAL) && n.parentElement) track(n.parentElement);
          if (n.matches(FULL) && n instanceof HTMLElement) track(n);
          for (const p of placeholders(n)) track(p);
        }
      }
    });
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      for (const e of tracked.values()) window.clearTimeout(e.timer);
      for (const id of timers) window.clearTimeout(id);
      host.replaceChildren();
      document.documentElement.removeAttribute('data-route-hold');
    };
  }, []);
  return <div ref={layer} aria-hidden="true" className="route-hold pointer-events-none absolute inset-0 z-10" />;
}
