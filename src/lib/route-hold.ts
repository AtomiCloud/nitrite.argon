import { LOADER_MIN_MS, NAV_START_EVENT } from '@/lib/loading';

/**
 * The second half of the page-loader debounce (the first half is CSS: a placeholder fades in only after ~300ms).
 * Once a page placeholder (a `loading.tsx` / Suspense skeleton holding LoadingSeal, or the full-page SealLoader) has
 * started to show, it stays at least LOADER_MIN_MS, so it never blinks on and straight off. React removes it the
 * moment the page arrives; when that is too early, this puts the very same placeholder back, in the same place, for
 * the rest of the minimum. Only <main> is touched: the header and tab bar stay as they are.
 *
 * While held, the arrived page waits underneath:
 * - unseen: opacity 0, no transition (loading.css), so nothing leaks; fixed bars inside it hide with it;
 * - unreachable: `content-visibility: hidden` (no taps, no Tab, not read out); the held placeholder lives outside
 *   it and keeps its `role=status`, so the loading state stays announced. Focus that was in <main> comes back;
 * - still: <main> keeps the height it had just before the swap, so the footer does not move twice.
 * Holding shows as `[data-route-hold-layer][data-holding]`; the styling is a <style> of its own, never an attribute on
 * React's elements, so a hold that overlaps hydration cannot cause a mismatch.
 *
 * One wait is one wait: when the arrived page brings its own nested placeholder (a Suspense fallback of the same
 * navigation), that one takes over at once, already shown (no second 300ms gap), and inherits the minimum. Any new
 * navigation (an in-app link, a router push via NAV_START_EVENT, Back/Forward) ends a hold at once.
 *
 * Plain inline JS (layout.tsx renders it inside <main>, after the page), not a React effect, so it is watching before
 * the server streams a fallback in, before hydration, on a hard load too. Its own layer lives in <body>, outside
 * React's tree, so hydration never sees it.
 */
export function routeHoldScript(min: number = LOADER_MIN_MS): string {
  return `(function(){
if (window.__routeHold) return; window.__routeHold = 1;
var MIN = ${Number(min)}, NAV = ${JSON.stringify(NAV_START_EVENT)};
var main = document.getElementById('main'); if (!main) return;
var SEAL = '[data-testid="loading-seal"]', FULL = '[data-testid="seal-loader"]', ANIM = 'loading-seal-in';
var LAYER = 'position:absolute;left:0;top:0;width:0;height:0;z-index:30;pointer-events:none';
var tracked = new Map(), hold = null, navSeq = 0, mainH = main.offsetHeight;
var host = document.createElement('div');
host.setAttribute('data-route-hold-layer', '');
host.style.cssText = LAYER;
document.body.appendChild(host);
// the hold's styling lives in a sheet of its own (no style/attribute on React's elements, so a hold that overlaps
// hydration cannot cause a mismatch): the arrived page unseen (opacity, no transition), <main> at its old height
var sheet = document.createElement('style');
sheet.id = 'route-hold-style';
document.head.appendChild(sheet);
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
var ro = window.ResizeObserver ? new ResizeObserver(function (entries) {
  entries.forEach(function (en) {
    if (en.target === main) { if (!hold) mainH = main.offsetHeight; return; }
    var e = tracked.get(en.target);
    if (e && e.shownAt != null && en.target.isConnected) e.box = pageBox(en.target);
  });
}) : null;
if (ro) ro.observe(main);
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
function track(root, inherit) {
  if (tracked.has(root) || host.contains(root)) return;
  tracked.set(root, { shownAt: null, box: null, seq: navSeq });
  if (ro) ro.observe(root);
  if (inherit != null) {
    root.setAttribute('data-loader-continue', '');
    markShown(root, inherit);
    return;
  }
  var at = startedAt(root);
  if (at != null) markShown(root, at);
}
function release() {
  if (!hold) return;
  var h = hold; hold = null;
  clearTimeout(h.timer);
  h.wrap.remove();
  host.style.cssText = LAYER;
  sheet.textContent = '';
  host.removeAttribute('data-holding');
  mainH = main.offsetHeight;
  var a = document.activeElement;
  if (h.focus && h.focus.isConnected && (!a || a === document.body)) h.focus.focus({ preventScroll: true });
}
function startHold(root, box, ms) {
  release();
  var m = pageBox(main), h = Math.max(mainH, box.y + box.h - m.y);
  var a = document.activeElement;
  hold = { wrap: document.createElement('div'), timer: 0, focus: a && a !== document.body && main.contains(a) ? a : null };
  host.style.cssText = 'position:absolute;z-index:30;pointer-events:none;left:' + m.x + 'px;top:' + m.y + 'px;width:' + m.w + 'px;height:' + h + 'px';
  hold.wrap.style.cssText = 'position:absolute;left:' + (box.x - m.x) + 'px;top:' + (box.y - m.y) + 'px;width:' + box.w + 'px;height:' + box.h + 'px';
  hold.wrap.appendChild(root);
  host.appendChild(hold.wrap);
  // content-visibility:hidden skips the arrived page: not painted (fixed bars included), not hit, not focusable, not
  // read out; opacity 0 as well, so not one frame can show it either way
  sheet.textContent = '#main>:not(script){content-visibility:hidden!important;opacity:0!important;transition:none!important}#main{height:' + h + 'px!important;overflow:clip!important}';
  // focus must not stay on a control that is now hidden
  if (hold.focus) hold.focus.blur();
  host.setAttribute('data-holding', '');
  hold.timer = setTimeout(release, ms);
}
function moveOn() { navSeq++; release(); }
document.addEventListener('click', function (ev) {
  if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  var a = ev.target instanceof Element ? ev.target.closest('a[href]') : null;
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  if (new URL(a.href, location.href).origin === location.origin) moveOn();
}, true);
window.addEventListener(NAV, moveOn);
window.addEventListener('popstate', moveOn);
main.addEventListener('animationstart', function (ev) {
  if (ev.animationName !== ANIM) return;
  tracked.forEach(function (e, root) { if (root.contains(ev.target)) markShown(root, performance.now()); });
}, true);
rootsIn(main).forEach(function (r) { track(r); });
new MutationObserver(function (records) {
  // look at the whole commit first: what left (shown placeholders) and what came (new placeholders)
  var gone = [], added = [];
  records.forEach(function (r) {
    r.removedNodes.forEach(function (n) {
      tracked.forEach(function (e, root) {
        if (n !== root && !n.contains(root)) return;
        tracked.delete(root);
        if (ro) ro.unobserve(root);
        if (e.shownAt != null && e.box && e.seq === navSeq) gone.push({ root: root, e: e });
      });
    });
    r.addedNodes.forEach(function (n) { added = added.concat(rootsIn(n)); });
  });
  added = added.filter(function (root) { return root.isConnected && main.contains(root); });
  var first = null;
  gone.forEach(function (g) { if (first == null || g.e.shownAt < first.e.shownAt) first = g; });
  if (added.length) {
    // a new placeholder ends any hold; if it replaces a shown one in the same commit (no navigation in between), it
    // is the same wait: shown at once, and it inherits the minimum
    release();
    added.forEach(function (root) { track(root, first ? first.e.shownAt : null); });
    return;
  }
  if (!first) return;
  var left = first.e.shownAt + MIN - performance.now();
  if (left > 16) startHold(first.root, first.e.box, left);
}).observe(main, { childList: true, subtree: true });
})();`;
}
