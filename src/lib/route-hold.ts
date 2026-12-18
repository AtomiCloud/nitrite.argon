import { LOADER_MIN_MS } from '@/lib/loading';

/**
 * The second half of the page-loader debounce (the first half is CSS: a placeholder fades in only after ~300ms).
 * Once a page placeholder (a `loading.tsx` / Suspense skeleton holding LoadingSeal, or the full-page SealLoader) has
 * started to show, it stays at least LOADER_MIN_MS, so it never blinks on and straight off. React removes it the
 * moment the page arrives; when that is too early, this puts the very same placeholder back in the same place for the
 * rest of the minimum, while the arrived page waits underneath at opacity 0 (no transition, so nothing leaks; fixed
 * bars of the page hide with it). Only <main> is touched: the header and tab bar stay as they are.
 *
 * Plain inline JS (layout.tsx renders it right after <main>), not a React effect, so it is watching before the server
 * streams a fallback in, before hydration, on a hard load too. Its own layer lives in <body>, outside React's tree.
 *
 * - The clock starts when the fade-in starts (`animationstart` of `loading-seal-in`; or read back from the running
 *   animation if the placeholder was already there).
 * - A new placeholder (the user navigated again) ends a hold at once: the new loader is the one that counts.
 * - While held, a transparent shield over <main> takes the taps; nothing is made inert, so focus is never dropped.
 *   The held placeholder keeps its `role=status`, so the loading state stays announced.
 * - <main> keeps at least the placeholder's height, so the footer does not jump.
 */
export function routeHoldScript(min: number = LOADER_MIN_MS): string {
  return `(function(){
if (window.__routeHold) return; window.__routeHold = 1;
var MIN = ${Number(min)};
var main = document.getElementById('main'); if (!main) return;
var SEAL = '[data-testid="loading-seal"]', FULL = '[data-testid="seal-loader"]', ANIM = 'loading-seal-in';
var tracked = new Map(), hold = null;
var host = document.createElement('div');
host.setAttribute('data-route-hold-layer', '');
host.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:30;pointer-events:none';
document.body.appendChild(host);
function rootsIn(n) {
  var out = [];
  if (!(n instanceof Element)) return out;
  if (n.matches(SEAL) && n.parentElement) out.push(n.parentElement);
  if (n.matches(FULL)) out.push(n);
  n.querySelectorAll(SEAL).forEach(function (s) { if (s.parentElement) out.push(s.parentElement); });
  n.querySelectorAll(FULL).forEach(function (s) { out.push(s); });
  return out;
}
function pageBox(el) {
  var r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
}
function markShown(root, at) {
  var e = tracked.get(root);
  if (!e || e.shownAt != null || !root.isConnected) return;
  e.shownAt = at; e.box = pageBox(root);
}
function startedAt(root) {
  if (!root.getAnimations) return null;
  var as = root.getAnimations({ subtree: true });
  for (var i = 0; i < as.length; i++) {
    var a = as[i];
    if (a.animationName !== ANIM || a.startTime == null) continue;
    var at = a.startTime + (a.effect && a.effect.getTiming().delay || 0);
    if (document.timeline.currentTime >= at) return at;
  }
  return null;
}
function track(root) {
  if (tracked.has(root) || host.contains(root)) return;
  tracked.set(root, { shownAt: null, box: null });
  var at = startedAt(root);
  if (at != null) markShown(root, at);
}
function release() {
  if (!hold) return;
  clearTimeout(hold.timer);
  hold.wrap.remove();
  host.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:30;pointer-events:none';
  main.style.minHeight = hold.minHeight;
  document.documentElement.removeAttribute('data-route-hold');
  hold = null;
}
function startHold(root, box, ms) {
  release();
  var m = pageBox(main);
  host.style.cssText = 'position:absolute;z-index:30;pointer-events:auto;left:' + m.x + 'px;top:' + m.y + 'px;width:' + m.w + 'px;height:' + Math.max(m.h, box.y + box.h - m.y) + 'px';
  var wrap = document.createElement('div');
  wrap.style.cssText = 'position:absolute;left:' + (box.x - m.x) + 'px;top:' + (box.y - m.y) + 'px;width:' + box.w + 'px;height:' + box.h + 'px';
  wrap.appendChild(root);
  host.appendChild(wrap);
  hold = { wrap: wrap, minHeight: main.style.minHeight, timer: setTimeout(release, ms) };
  main.style.minHeight = Math.max(0, box.y + box.h - m.y) + 'px';
  document.documentElement.setAttribute('data-route-hold', '');
}
function removed(n) {
  tracked.forEach(function (e, root) {
    if (n !== root && !n.contains(root)) return;
    tracked.delete(root);
    if (e.shownAt == null || !e.box) return;
    var left = e.shownAt + MIN - performance.now();
    if (left > 16) startHold(root, e.box, left);
  });
}
main.addEventListener('animationstart', function (ev) {
  if (ev.animationName !== ANIM) return;
  tracked.forEach(function (e, root) { if (root.contains(ev.target)) markShown(root, performance.now()); });
}, true);
rootsIn(main).forEach(track);
new MutationObserver(function (records) {
  records.forEach(function (r) {
    r.removedNodes.forEach(removed);
    r.addedNodes.forEach(function (n) {
      var roots = rootsIn(n);
      if (roots.length && hold) release();
      roots.forEach(track);
    });
  });
}).observe(main, { childList: true, subtree: true });
})();`;
}
