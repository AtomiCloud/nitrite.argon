/**
 * Pure rules behind the loading feedback (components/shell/nav-progress.tsx, components/brand/loading-seal.tsx).
 *
 * The bar of the family doctrine: every interaction answers at once (a pressed link + the top progress bar, a button
 * that goes busy). The LOADER itself is debounced, so a fast connection feels snappy instead of flickering:
 *  - it shows only once the wait has lasted `LOADER_DELAY_MS` (a fast load never shows one at all), and
 *  - once shown it stays at least `LOADER_MIN_MS` (it never blinks on and straight off).
 * Page loads replace the content area in place (the page skeleton with the seal, no card, no scrim; header and nav
 * stay). Screen readers hear "loading" once (a slow load) or never (a fast one). Controls that leave the page
 * (sign-in, log out, the landing CTA) are the exception: their loader shows on the press (`useLeaving`).
 */

/** How long a wait may last before any loader (page placeholder, button loader, filter pill) shows. */
export const LOADER_DELAY_MS = 300;

/** Once shown, a loader stays at least this long, so it never flickers. */
export const LOADER_MIN_MS = 400;

/**
 * A control that leaves the page (sign-in, log out, the landing CTA) ignores repeat presses for this long after the
 * first one; after that it stays busy but a press can retry a navigation the user stopped.
 */
export const LEAVING_GUARD_MS = 3_000;

/** The progress bar gives up after this long (a navigation that never lands must not leave it running forever). */
export const PROGRESS_SAFETY_MS = 15_000;

/** How long the bar stays after finishing, so its last sweep to 100% is seen before it fades. */
export const PROGRESS_FINISH_MS = 280;

/** The bits of a click we need (a MouseEvent satisfies it). */
export interface ClickLike {
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** The bits of an anchor we need (an HTMLAnchorElement satisfies it, `download` as "has the attribute"). */
export interface AnchorLike {
  href: string;
  target: string;
  download: boolean;
}

/**
 * Does this click start an in-app navigation that is worth a progress bar? Returns the destination, or null for
 * anything else: a modified click (new tab/window), a download, another origin, a hash jump on the same page, a
 * click on the page we are already on, or a click something already handled (`defaultPrevented`).
 */
export function navigationTarget(click: ClickLike, anchor: AnchorLike | null, current: URL): URL | null {
  if (!anchor || click.defaultPrevented || click.button !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  if (anchor.download || (anchor.target && anchor.target !== '_self')) return null;
  let to: URL;
  try {
    to = new URL(anchor.href, current);
  } catch {
    return null;
  }
  if (to.origin !== current.origin) return null;
  if (to.pathname === current.pathname && to.search === current.search) return null; // same page or a #hash jump
  return to;
}

/** Dispatched by `startNavProgress` for navigations no link click starts (router.push after a submit). */
export const NAV_START_EVENT = 'nav-progress:start';

/** Start the top progress bar for a programmatic navigation (`router.push/replace`); it ends when the URL changes. */
export function startNavProgress(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NAV_START_EVENT));
}

/** Next progress value for a trickle step: eases toward (never reaching) 0.95 so a slow load still looks alive. */
export function trickle(progress: number): number {
  return Math.min(0.95, progress + (1 - progress) * 0.07 + 0.01);
}

/** Marks a mounted route loader (loading-seal.tsx). The progress bar keeps running while one is in the page. */
export const LOADING_BOUNDARY_ATTR = 'data-loading-boundary';

type Timers = { set: (fn: () => void, ms: number) => unknown; clear: (id: unknown) => void };
const realTimers: Timers = {
  set: (fn, d) => setTimeout(fn, d),
  clear: id => clearTimeout(id as ReturnType<typeof setTimeout>),
};

/**
 * The debounce for one loader: feed it "busy" / "not busy" with `set`; it calls `onChange(visible)` when the loader
 * should appear (busy for `delay` ms) or go (not busy, and shown for at least `min` ms). `delay: 0` shows it at once
 * (a control that leaves the page). `now` and `timers` are injectable for unit tests.
 */
export function createLoaderGate(
  onChange: (visible: boolean) => void,
  {
    delay: delayOpt = LOADER_DELAY_MS,
    min = LOADER_MIN_MS,
    now = () => Date.now(),
    timers = realTimers,
    initial = false,
  }: {
    /** ms before showing; a function is read at each press, so a caller can change it without losing state */
    delay?: number | (() => number);
    min?: number;
    now?: () => number;
    timers?: Timers;
    /** already busy when it starts (a control rendered busy): shown from the start, no delay */
    initial?: boolean;
  } = {},
) {
  const delayNow = () => (typeof delayOpt === 'function' ? delayOpt() : delayOpt);
  let busy = initial;
  let visible = initial;
  let shownAt = initial ? now() : 0;
  let timer: unknown = null;
  const clear = () => {
    if (timer != null) timers.clear(timer);
    timer = null;
  };
  const show = () => {
    timer = null;
    visible = true;
    shownAt = now();
    onChange(true);
  };
  const hide = () => {
    timer = null;
    visible = false;
    onChange(false);
  };
  return {
    set(next: boolean) {
      if (next === busy) return;
      busy = next;
      clear();
      if (busy) {
        if (visible) return; // came back inside the minimum: just keep it
        const delay = delayNow();
        if (delay <= 0) show();
        else timer = timers.set(show, delay);
      } else if (visible) {
        const left = shownAt + min - now();
        if (left <= 0) hide();
        else timer = timers.set(hide, left);
      }
    },
    /** stop any pending show/hide (unmount) */
    dispose: clear,
  };
}

/**
 * Call `onShow` once, `ms` from now, unless the returned cancel runs first (the route landed within the delay).
 * The timer functions are injectable so a unit test can drive them without real time.
 */
export function startDelayed(
  onShow: () => void,
  ms: number = LOADER_DELAY_MS,
  timers: { set: (fn: () => void, ms: number) => unknown; clear: (id: unknown) => void } = {
    set: (fn, d) => setTimeout(fn, d),
    clear: id => clearTimeout(id as ReturnType<typeof setTimeout>),
  },
): () => void {
  const id = timers.set(onShow, ms);
  return () => timers.clear(id);
}
