import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOADER_DELAY_MS, navigationTarget, startDelayed, trickle, type AnchorLike, type ClickLike } from './loading';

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

  it('is about 100ms', () => {
    expect(LOADER_DELAY_MS).toBe(100);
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
