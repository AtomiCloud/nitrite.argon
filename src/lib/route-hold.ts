import { LOADER_MIN_MS, NAV_START_EVENT } from '@/lib/loading';

/**
 * The second half of the page-loader debounce (the first half is CSS: a placeholder fades in only after ~300ms).
 * Once a page placeholder (a `loading.tsx` / Suspense skeleton holding LoadingSeal, or the full-page SealLoader) has
 * started to show, it stays at least LOADER_MIN_MS, so it never blinks on and straight off. React removes it the
 * moment the page arrives; when that is too early, this puts the very same placeholder back, in the same place, for
 * the rest of the minimum. Only <main> is touched: the header and tab bar stay as they are.
 *
 * While held, the arrived page waits underneath:
 * - unseen: opacity 0, no transition, so nothing leaks; fixed bars inside it hide with it; taps pass it by
 *   (pointer-events none), so nothing unseen can be pressed. The held placeholder keeps its `role=status`;
 * - yet not locked: the moment the page is used (focus moves into it, by Tab or by the page's own focus call, a key
 *   is pressed in it, or <main> is tapped), the hold ends and the page shows, so nothing is ever used blind and a
 *   page that focuses something on arrival keeps that focus;
 * - still: <main> keeps the height it had just before the swap, so the footer does not move twice.
 * Holding shows as `[data-route-hold-layer][data-holding]`; the styling is a <style> of its own, never an attribute on
 * React's elements, so a hold that overlaps hydration cannot cause a mismatch.
 *
 * One wait is one wait: when the arrived page brings its own nested placeholder (a Suspense fallback of the same
 * navigation), that one takes over at once, already shown (no second 300ms gap), and inherits the minimum. Any new
 * navigation (an in-app link to another path or query, a router push via NAV_START_EVENT, Back/Forward; not a #hash
 * jump) ends a hold at once, and so does the arrived page opening a full-screen layer of its own (a portal into <body>).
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
  place = placeOf(location); // a placeholder means the URL of this wait is current: Back/Forward compares against it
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
}
function startHold(root, box, ms) {
  release();
  place = placeOf(location);
  var m = pageBox(main), h = Math.max(mainH, box.y + box.h - m.y);
  hold = { wrap: document.createElement('div'), timer: 0 };
  host.style.cssText = 'position:absolute;z-index:30;pointer-events:none;left:' + m.x + 'px;top:' + m.y + 'px;width:' + m.w + 'px;height:' + h + 'px';
  hold.wrap.style.cssText = 'position:absolute;left:' + (box.x - m.x) + 'px;top:' + (box.y - m.y) + 'px;width:' + box.w + 'px;height:' + box.h + 'px';
  hold.wrap.appendChild(root);
  host.appendChild(hold.wrap);
  sheet.textContent = '#main>:not(script){opacity:0!important;transition:none!important;pointer-events:none!important}#main{height:' + h + 'px!important;overflow:clip!important}';
  host.setAttribute('data-holding', '');
  hold.timer = setTimeout(release, ms);
}
function moveOn() { navSeq++; release(); }
// a navigation = another path or query on this site; a #hash jump (Skip to content) stays on the page
function placeOf(u) { return u.pathname + u.search; }
// where this document is (path + query), kept current at every placeholder and hold, for the popstate fallback
var place = placeOf(location);
document.addEventListener('click', function (ev) {
  if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  var a = ev.target instanceof Element ? ev.target.closest('a[href]') : null;
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  var u = new URL(a.href, location.href);
  if (u.origin === location.origin && placeOf(u) !== placeOf(location)) moveOn();
}, true);
window.addEventListener(NAV, moveOn);
if (window.navigation && window.navigation.addEventListener) {
  // every navigation of this document (push, replace, Back/Forward), told apart from a #hash jump
  window.navigation.addEventListener('navigate', function (ev) {
    if (ev.hashChange || ev.downloadRequest) return;
    var u = new URL(ev.destination.url);
    if (u.origin === location.origin && placeOf(u) !== placeOf(location)) moveOn();
  });
} else {
  window.addEventListener('popstate', function () {
    var now = placeOf(location);
    if (now !== place) moveOn();
    place = now;
  });
}
// the page is being used: show it (capture, so this runs before the page's own handlers)
['focusin', 'keydown', 'pointerdown'].forEach(function (type) {
  main.addEventListener(type, function () { if (hold) release(); }, true);
});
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
// (observed after <main>, so in a commit that brings both, the hold starts first and then ends here)
// the arrived page opening a full-screen layer of its own (a portal straight into <body>: e.g. the card-saving
// screen) is the next state: the hold ends, so the old skeleton cannot show again once that layer closes
var QUIET = { SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, TEMPLATE: 1, 'NEXT-ROUTE-ANNOUNCER': 1, 'NEXTJS-PORTAL': 1 };
new MutationObserver(function (records) {
  if (!hold) return;
  records.forEach(function (r) {
    r.addedNodes.forEach(function (n) {
      if (hold && n instanceof HTMLElement && n !== host && !QUIET[n.tagName]) release();
    });
  });
}).observe(document.body, { childList: true });
})();`;
}
