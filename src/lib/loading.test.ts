import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  createLoaderGate,
  LOADER_DELAY_MS,
  LOADER_MIN_MS,
  navigationTarget,
  startDelayed,
  trickle,
  type AnchorLike,
  type ClickLike,
} from './loading';

const here = new URL('https://snatcherseal.test/schedules?date=18-12-2026');
const plain: ClickLike = {
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
};
const link = (href: string, extra: Partial<AnchorLike> = {}): AnchorLike => ({
  href,
  target: '',
  download: false,
  ...extra,
});

describe('navigationTarget', () => {
  it('returns the destination of a plain click on an in-app link', () => {
    // arrange
    const a = link('https://snatcherseal.test/bookings?userId=u1');
    // act
    const to = navigationTarget(plain, a, here);
    // assert
    expect(to?.pathname).toBe('/bookings');
    expect(to?.search).toBe('?userId=u1');
  });

  it('counts a search-only change as a navigation (filters, pagination)', () => {
    expect(navigationTarget(plain, link('https://snatcherseal.test/schedules?date=19-12-2026'), here)).not.toBeNull();
  });

  it.each([
    ['the page we are on', link('https://snatcherseal.test/schedules?date=18-12-2026')],
    ['a hash jump on this page', link('https://snatcherseal.test/schedules?date=18-12-2026#main')],
    ['another origin', link('https://example.com/bookings')],
    ['a new-tab link', link('https://snatcherseal.test/bookings', { target: '_blank' })],
    ['a download', link('https://snatcherseal.test/file.csv', { download: true })],
    ['no anchor at all', null],
  ])('ignores %s', (_name, a) => {
    expect(navigationTarget(plain, a, here)).toBeNull();
  });

  it.each([
    ['a ctrl click', { ctrlKey: true }],
    ['a cmd click', { metaKey: true }],
    ['a shift click', { shiftKey: true }],
    ['a middle click', { button: 1 }],
    ['a click something else handled', { defaultPrevented: true }],
  ])('ignores %s', (_name, extra) => {
    const a = link('https://snatcherseal.test/bookings');
    expect(navigationTarget({ ...plain, ...extra }, a, here)).toBeNull();
  });
});

describe('startDelayed', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the loader only after the delay', () => {
    // arrange
    vi.useFakeTimers();
    const show = vi.fn();
    // act
    startDelayed(show);
    vi.advanceTimersByTime(LOADER_DELAY_MS - 1);
    const early = show.mock.calls.length;
    vi.advanceTimersByTime(1);
    // assert
    expect(early).toBe(0);
    expect(show).toHaveBeenCalledTimes(1);
  });

  it('never shows it when the route lands inside the delay (a fast navigation)', () => {
    // arrange
    vi.useFakeTimers();
    const show = vi.fn();
    const cancel = startDelayed(show);
    // act
    vi.advanceTimersByTime(40);
    cancel();
    vi.advanceTimersByTime(1000);
    // assert
    expect(show).not.toHaveBeenCalled();
  });

  it('is ~300ms, and the CSS debounce uses the same numbers', () => {
    expect(LOADER_DELAY_MS).toBe(300);
    expect(LOADER_MIN_MS).toBe(400);
    const css = readFileSync('src/app/loading.css', 'utf8');
    expect(css).toContain(`--loader-delay: ${LOADER_DELAY_MS}ms;`);
    expect(css).toContain(`--loader-min: ${LOADER_MIN_MS}ms;`);
  });
});

describe('createLoaderGate (show late, never flicker)', () => {
  afterEach(() => vi.useRealTimers());
  const gate = (opts: Parameters<typeof createLoaderGate>[1] = {}) => {
    vi.useFakeTimers();
    const seen: boolean[] = [];
    const g = createLoaderGate(v => seen.push(v), { now: () => Date.now(), ...opts });
    return { g, seen };
  };

  it('a quick wait (under the delay) never shows the loader', () => {
    // arrange
    const { g, seen } = gate();
    // act
    g.set(true);
    vi.advanceTimersByTime(LOADER_DELAY_MS - 1);
    g.set(false);
    vi.advanceTimersByTime(2000);
    // assert
    expect(seen).toEqual([]);
  });

  it('a longer wait shows it after the delay', () => {
    // arrange
    const { g, seen } = gate();
    // act
    g.set(true);
    vi.advanceTimersByTime(LOADER_DELAY_MS);
    // assert
    expect(seen).toEqual([true]);
  });

  it('once shown it stays at least the minimum, even if the wait ends right after', () => {
    // arrange
    const { g, seen } = gate();
    g.set(true);
    vi.advanceTimersByTime(LOADER_DELAY_MS + 20); // shown 20ms ago
    // act
    g.set(false);
    vi.advanceTimersByTime(LOADER_MIN_MS - 21);
    const early = [...seen];
    vi.advanceTimersByTime(1);
    // assert
    expect(early).toEqual([true]);
    expect(seen).toEqual([true, false]);
  });

  it('a loader shown longer than the minimum goes as soon as the wait ends', () => {
    // arrange
    const { g, seen } = gate();
    g.set(true);
    vi.advanceTimersByTime(LOADER_DELAY_MS + LOADER_MIN_MS + 100);
    // act
    g.set(false);
    // assert
    expect(seen).toEqual([true, false]);
  });

  it('busy again inside the minimum keeps the same loader (no off-on blink)', () => {
    // arrange
    const { g, seen } = gate();
    g.set(true);
    vi.advanceTimersByTime(LOADER_DELAY_MS);
    g.set(false);
    vi.advanceTimersByTime(100);
    // act
    g.set(true);
    vi.advanceTimersByTime(5000);
    // assert
    expect(seen).toEqual([true]);
  });

  it('delay 0 shows it on the press (a control that leaves the page)', () => {
    // arrange
    const { g, seen } = gate({ delay: 0 });
    // act
    g.set(true);
    // assert
    expect(seen).toEqual([true]);
  });

  it('busy from the start is shown from the start, and still keeps the minimum', () => {
    // arrange
    const { g, seen } = gate({ initial: true });
    // act
    g.set(false);
    vi.advanceTimersByTime(LOADER_MIN_MS);
    // assert
    expect(seen).toEqual([false]);
  });

  it('a delay given as a function is read at each press (the caller can change it without losing state)', () => {
    // arrange
    let delay = LOADER_DELAY_MS;
    const { g, seen } = gate({ delay: () => delay });
    // act
    delay = 0;
    g.set(true);
    // assert
    expect(seen).toEqual([true]);
  });

  it('dispose cancels a pending show', () => {
    // arrange
    const { g, seen } = gate();
    g.set(true);
    // act
    g.dispose();
    vi.advanceTimersByTime(5000);
    // assert
    expect(seen).toEqual([]);
  });
});

describe('trickle', () => {
  it('moves forward every step and never completes by itself', () => {
    // arrange
    let p = 0.12;
    // act
    for (let i = 0; i < 200; i++) {
      const next = trickle(p);
      expect(next).toBeGreaterThanOrEqual(p);
      p = next;
    }
    // assert
    expect(p).toBe(0.95);
  });
});
