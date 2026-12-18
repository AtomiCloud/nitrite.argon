import { describe, expect, it } from 'vitest';
import { LOADER_MIN_MS, NAV_START_EVENT } from './loading';
import { routeHoldScript } from './route-hold';

describe('routeHoldScript (inline, so it must be valid plain JS on its own)', () => {
  it('parses as a script', () => {
    // arrange
    const src = routeHoldScript();
    // act
    const compile = () => new Function(src);
    // assert
    expect(compile).not.toThrow();
  });

  it('uses the shared minimum and navigation-start event', () => {
    expect(routeHoldScript()).toContain(`var MIN = ${LOADER_MIN_MS}, NAV = ${JSON.stringify(NAV_START_EVENT)};`);
  });

  it('does nothing without a <main id=main> (and installs once)', () => {
    // arrange: a bare stand-in for window/document
    const win: Record<string, unknown> = {};
    const doc = { getElementById: () => null };
    // act
    new Function('window', 'document', routeHoldScript())(win, doc);
    // assert
    expect(win.__routeHold).toBe(1);
  });
});
