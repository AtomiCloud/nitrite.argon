/** Fit checks run in the page (see i18n-fit.spec.ts; fixtures in fit-detect.spec.ts). Self-contained: Playwright
 * serialises the function, so everything it uses is declared inside it. */
export type Issue = { kind: string; what: string; detail: string };

/**
 * Runs in the page: every fit problem under `root` (the page, or the open menu / dialog matching `rootSel`).
 *  - text-overflow: an element's own text is wider than it (scrollWidth > clientWidth), unless it is cut on purpose with
 *    an ellipsis and a title that says the whole thing;
 *  - text-spills: text runs past its box's content edge sideways (centred text spills both ways, which scrollWidth never
 *    shows; this is how 跟随系统 ran out of its pill), or past its box's bottom/top;
 *  - clipped: a line of text or a control reaches past an ancestor that cuts it off (overflow hidden / clip), on either
 *    axis, and that ancestor cannot scroll it into view. Every such ancestor counts, not only the nearest: what a scroller
 *    can bring into view is then held to the scroller's own box by the ancestors above it;
 *  - off-screen: past the left or right edge of the screen (and, inside something fixed, past the top or bottom);
 *  - outside-panel: past the menu or dialog it belongs to, or the menu / dialog itself past the screen;
 *  - page-scrolls-sideways: the page is wider than the screen;
 *  - targets-overlap: two tap targets on top of each other in the same layer (wholly or partly), unless one is inside
 *    the other in the DOM (a control and its own label or inner part).
 */
export function detect(rootSel: string | null): Issue[] {
  const TOL = 1;
  const out: Issue[] = [];
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  // the open one: the last match that is on screen (a closed dialog can still be in the page)
  const root: Element | null = rootSel
    ? ([...document.querySelectorAll(rootSel)].reverse().find(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility === 'visible';
      }) ?? null)
    : document.body;
  if (!root) return [{ kind: 'no-popup', what: rootSel ?? '', detail: 'nothing open to check' }];

  const describe = (el: Element) => {
    const id = el.getAttribute('data-testid') ?? el.getAttribute('data-slot') ?? '';
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    return `<${el.tagName.toLowerCase()}${id ? ` ${id}` : ''}> "${text}"`;
  };
  const px = (n: number) => Math.round(n);
  const ignored = (el: Element) =>
    !!el.closest('[aria-hidden="true"],[data-fit-ignore],svg,canvas,[data-sonner-toaster],[inert]');
  const shown = (el: Element) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) === 0) return false;
    // inside a closed <details> (a collapsed FAQ answer, 'More filters') or anything else not rendered
    if (!el.checkVisibility()) return false;
    // visually hidden (sr-only), or inside something that is: clipped to nothing
    for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) {
      const ps = p === el ? cs : getComputedStyle(p);
      if (ps.position === 'absolute' && (ps.clip === 'rect(0px, 0px, 0px, 0px)' || ps.clipPath === 'inset(50%)'))
        return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const scrolls = (cs: CSSStyleDeclaration, axis: 'x' | 'y') =>
    /(auto|scroll)/.test(axis === 'x' ? cs.overflowX : cs.overflowY);
  const clips = (cs: CSSStyleDeclaration, axis: 'x' | 'y') =>
    (axis === 'x' ? cs.overflowX : cs.overflowY) !== 'visible';
  const words = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();
  /** cut on purpose: an ellipsis, with a title that carries the very words that were cut */
  const meantCut = (el: Element, cs: CSSStyleDeclaration) => {
    if (cs.textOverflow !== 'ellipsis') return false;
    const said = words(el.textContent);
    return said.length > 0 && words(el.closest('[title]')?.getAttribute('title')).includes(said);
  };
  /** the box inside the border (what overflow cuts to) */
  const paddingBox = (el: Element, cs: CSSStyleDeclaration) => {
    const b = el.getBoundingClientRect();
    const bl = parseFloat(cs.borderLeftWidth);
    const bt = parseFloat(cs.borderTopWidth);
    return {
      left: b.left + bl,
      top: b.top + bt,
      right: b.left + bl + el.clientWidth,
      bottom: b.top + bt + el.clientHeight,
    };
  };
  type Box = { left: number; top: number; right: number; bottom: number };
  /** the fixed or sticky box an element rides in (or null: the page itself) */
  const layer = (el: Element): Element | null => {
    for (let p: Element | null = el; p && p !== document.body; p = p.parentElement)
      if (/^(fixed|sticky)$/.test(getComputedStyle(p).position)) return p;
    return null;
  };
  /** The card a link stretches over (an absolute ::after laid over its nearest positioned ancestor), or null. */
  const cardOf = (link: Element): Element | null => {
    if (!link.matches('a[href]')) return null;
    const after = getComputedStyle(link, '::after');
    if (after.content === 'none' || after.position !== 'absolute') return null;
    let card: Element | null = link.parentElement;
    while (card && getComputedStyle(card).position === 'static') card = card.parentElement;
    return card;
  };
  /**
   * `link` stretches over its card (an ::after laid over the card) and `other`, inside that card, is lifted above
   * it (a positioned box with a z-index on the way up to the card): a tap there reaches `other`, as designed.
   */
  const raisedOver = (link: Element, other: Element) => {
    const card = cardOf(link);
    if (!card?.contains(other)) return false;
    for (let p: Element | null = other; p && p !== card; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.position !== 'static' && cs.zIndex !== 'auto') return true;
    }
    return false;
  };
  const PANEL =
    '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[data-radix-popper-content-wrapper] > *';
  const panelOf = (el: Element) => el.parentElement?.closest(PANEL) ?? null;
  const seen = new Set<string>();
  const report = (kind: string, el: Element, detail: string) => {
    const key = `${kind}|${describe(el)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind, what: describe(el), detail });
  };

  /**
   * Hold a box (a line of text, a control) against everything that can cut it: each ancestor that clips, nearest first.
   * A clipping ancestor that cannot scroll on that axis must contain it; one that scrolls can bring it into view, so from
   * there up what matters is the scroller's own box. `self` also counts the element itself (text inside a fixed-height
   * button that hides its overflow). A scroller cannot reach what lies before its start (left of its scroll origin, or
   * above it): that part is cut off for good. Then the screen (the element's own fixed position counts) and the panel it
   * belongs to. Returns the part actually on view (a row scrolled out of its list is not on top of anything).
   */
  const hold = (el: Element, r: Box, self: boolean): Box => {
    let x = { a: r.left, b: r.right };
    let y = { a: r.top, b: r.bottom };
    const vis = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    let fixed = false;
    for (let p: Element | null = el; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      // overflow does not apply to an inline box; a control's own overflow cuts its insides, not itself
      if ((self || p !== el) && p !== document.body && cs.display !== 'inline' && (clips(cs, 'x') || clips(cs, 'y'))) {
        // a rotated or scaled box: its on-screen rectangle is not the shape it cuts to, so allow the whole of it
        const turned =
          (cs.transform !== 'none' && !/^matrix\(1, 0, 0, 1,/.test(cs.transform)) ||
          !/^(none|0deg)$/.test(cs.rotate) ||
          !/^(none|1)$/.test(cs.scale);
        const pb = turned ? p.getBoundingClientRect() : paddingBox(p, cs);
        for (const axis of ['x', 'y'] as const) {
          if (!clips(cs, axis)) continue;
          const span = axis === 'x' ? x : y;
          const [lo, hi] = axis === 'x' ? [pb.left, pb.right] : [pb.top, pb.bottom];
          const out_ = span.a < lo - TOL || span.b > hi + TOL;
          if (out_ && !scrolls(cs, axis) && !(axis === 'x' && meantCut(p, cs)))
            report('clipped', el, `${axis}: ${px(span.a)}..${px(span.b)} outside ${describe(p)} ${px(lo)}..${px(hi)}`);
          // before the scroller's origin: no scrolling brings it back
          const origin = lo - (axis === 'x' ? p.scrollLeft : p.scrollTop);
          if (scrolls(cs, axis) && span.a < origin - TOL)
            report(
              'clipped',
              el,
              `${axis}: starts at ${px(span.a)}, before where ${describe(p)} can scroll to (${px(origin)})`,
            );
          // what lies beyond is either reported, scrolled into view, or cut on purpose: the visible part goes on
          const next = scrolls(cs, axis) ? { a: lo, b: hi } : { a: Math.max(span.a, lo), b: Math.min(span.b, hi) };
          if (axis === 'x') {
            x = next;
            vis.left = Math.max(vis.left, lo);
            vis.right = Math.min(vis.right, hi);
          } else {
            y = next;
            vis.top = Math.max(vis.top, lo);
            vis.bottom = Math.min(vis.bottom, hi);
          }
        }
      }
      if (cs.position === 'fixed') {
        fixed = true;
        break; // nothing above a fixed box cuts it
      }
    }
    if (x.a < -TOL) report('off-screen', el, `left ${px(x.a)} < 0`);
    if (x.b > vw + TOL) report('off-screen', el, `right ${px(x.b)} > viewport ${vw}`);
    if (fixed && (y.a < -TOL || y.b > vh + TOL))
      report('off-screen', el, `${px(y.a)}..${px(y.b)} outside the viewport height ${vh} (fixed: cannot scroll to it)`);
    const panel = panelOf(el);
    if (panel) {
      const pr = panel.getBoundingClientRect();
      if (x.a < pr.left - TOL || x.b > pr.right + TOL || y.a < pr.top - TOL || y.b > pr.bottom + TOL)
        report(
          'outside-panel',
          el,
          `outside its ${panel.getAttribute('role') ?? 'panel'} (${px(x.a)}..${px(x.b)}×${px(y.a)}..${px(y.b)} vs ${px(pr.left)}..${px(pr.right)}×${px(pr.top)}..${px(pr.bottom)})`,
        );
    }
    return vis;
  };

  const all = [...root.querySelectorAll('*')].filter(el => !ignored(el) && shown(el));

  // the page as a whole, or the open menu / dialog as a whole
  if (!rootSel) {
    const sw = document.documentElement.scrollWidth;
    // exact: scrollWidth is whole pixels, and one is enough for the page to slide sideways
    if (sw > vw) out.push({ kind: 'page-scrolls-sideways', what: 'page', detail: `${sw}px wide in ${vw}px` });
  } else {
    const r = root.getBoundingClientRect();
    if (r.left < -TOL || r.right > vw + TOL || r.top < -TOL || r.bottom > vh + TOL)
      report(
        'outside-panel',
        root,
        `the panel itself ${px(r.left)}..${px(r.right)}×${px(r.top)}..${px(r.bottom)} off a ${vw}×${vh} screen`,
      );
  }

  // 1) text wider than its box
  for (const el of all) {
    const ownText = [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    if (!ownText) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'inline' || el.clientWidth === 0) continue;
    if (el.scrollWidth <= el.clientWidth + TOL) continue;
    if (scrolls(cs, 'x') || meantCut(el, cs)) continue;
    report('text-overflow', el, `scrollWidth ${el.scrollWidth} > ${el.clientWidth}`);
  }

  // 2) every line of text: inside its own box, and held against what clips it, the screen and its panel
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (!parent || !n.textContent!.trim() || ignored(parent) || !shown(parent)) continue;
    let host: Element | null = parent;
    while (host && /^(inline|contents)$/.test(getComputedStyle(host).display)) host = host.parentElement;
    if (!host) continue;
    const hcs = getComputedStyle(host);
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const line of [...range.getClientRects()]) {
      if (line.width <= 0 || line.height <= 0) continue;
      if (host !== document.body && !scrolls(hcs, 'x') && !meantCut(host, hcs)) {
        // sideways against its content box: text running into the padding is already over an edge drawn there
        const b = host.getBoundingClientRect();
        const left = b.left + parseFloat(hcs.borderLeftWidth) + parseFloat(hcs.paddingLeft);
        const right = b.right - parseFloat(hcs.borderRightWidth) - parseFloat(hcs.paddingRight);
        if (line.left < left - TOL || line.right > right + TOL)
          report('text-spills', host, `text ${px(line.left)}..${px(line.right)} vs box ${px(left)}..${px(right)}`);
        // up or down: a whole line outside its box (a fixed-height pill whose words wrapped onto a second line). Its
        // middle, not its edges: glyphs reach a little past a tight line box by design
        const mid = (line.top + line.bottom) / 2;
        if (!scrolls(hcs, 'y') && (mid < b.top || mid > b.bottom))
          report(
            'text-spills',
            host,
            `text ${px(line.top)}..${px(line.bottom)} vs box ${px(b.top)}..${px(b.bottom)} (y)`,
          );
      }
      hold(parent, line, true);
    }
  }

  // 3) every control: held the same way
  const INTERACTIVE =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,[role="button"],[role="tab"],[role="radio"],[role="checkbox"],[role="switch"],[role="menuitem"],[role="option"],[role="combobox"]';
  // each with the part of it on view; a link stretched over its card takes taps on the whole card
  const targets = all
    .filter(e => e.matches(INTERACTIVE))
    .map(el => {
      const r = hold(el, el.getBoundingClientRect(), false);
      const card = cardOf(el);
      return { el, r: card ? card.getBoundingClientRect() : r };
    });

  // 3b) anything else that paints (a box with a fill or an edge, an image): held the same way. Artwork meant to bleed
  // out of its frame is marked data-fit-ignore
  const painted = (el: Element) => {
    if (/^(IMG|VIDEO|PICTURE|IFRAME)$/.test(el.tagName)) return true;
    const cs = getComputedStyle(el);
    const seen_ = (c: string) => !/^(transparent|rgba\(.*,\s*0\))$/.test(c);
    return (
      seen_(cs.backgroundColor) ||
      cs.backgroundImage !== 'none' ||
      (parseFloat(cs.borderTopWidth) + parseFloat(cs.borderLeftWidth) > 0 && seen_(cs.borderTopColor))
    );
  };
  for (const el of all) if (!el.matches(INTERACTIVE) && painted(el)) hold(el, el.getBoundingClientRect(), false);

  // 4) two tap targets on top of each other in the same layer
  const real = targets.filter(t => t.r.right - t.r.left >= 4 && t.r.bottom - t.r.top >= 4);
  for (let i = 0; i < real.length; i++)
    for (let j = i + 1; j < real.length; j++) {
      const a = real[i]!;
      const b = real[j]!;
      // one inside the other in the DOM: a control and its own label or inner part
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (a.el.closest('label')?.contains(b.el) || b.el.closest('label')?.contains(a.el)) continue;
      // content scrolling under a fixed or sticky bar (the tab bar, a sticky price bar) is by design
      if (layer(a.el) !== layer(b.el)) continue;
      // a card that is one big link (its ::after covers the card) with a control raised above it, by design
      if (raisedOver(a.el, b.el) || raisedOver(b.el, a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w <= 2 || h <= 2) continue;
      out.push({
        kind: 'targets-overlap',
        what: `${describe(a.el)} × ${describe(b.el)}`,
        detail: `${px(w)}×${px(h)}px`,
      });
    }
  return out;
}
