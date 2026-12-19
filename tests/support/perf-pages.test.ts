import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import budgets from '../../scripts/perf/budgets.json';

/**
 * What the performance gate opens (`PAGES` in scripts/perf/measure.mjs). The script is plain JavaScript with no
 * types, so it is imported through a variable path and only what this test reads is typed here.
 */
const script = new URL('../../scripts/perf/measure.mjs', import.meta.url).href;
type Page = {
  path: string | (() => string);
  expect: RegExp;
  ready: string;
  healthy?: string;
  /** a POST that puts the mock zinc in the state the page needs */
  mock?: { post: string; body: () => unknown };
};

/** 23:59:30 on 19 December 2026 in Singapore: the days the gate opens are counted from this instant. */
const BEFORE_MIDNIGHT = Date.UTC(2026, 11, 19, 15, 59, 30);
/** half a minute later it is 20 December there */
const AFTER_MIDNIGHT = Date.UTC(2026, 11, 19, 16, 0, 0);

const pathOf = (page: Page) => (typeof page.path === 'function' ? page.path() : page.path);

describe('the performance gate', () => {
  beforeEach(() => {
    // the script reads the clock once, when it is loaded: pin that instant and load it afresh, so the result
    // does not depend on when the test runs
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(BEFORE_MIDNIGHT);
    vi.resetModules();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens Purchase Tickets three days ahead and counts only a page that shows a departure', async () => {
    // Arrange
    const { PAGES } = (await import(script)) as { PAGES: Record<string, Page> };
    // Act
    const schedules = PAGES.schedules;
    // Assert: a bare /schedules is today, and after today's last departure it is the empty state, whose
    // illustration was the largest paint (4.3 s) on 2026-12-19 at 19:26 Singapore time and failed every branch
    expect(pathOf(schedules)).toBe('/schedules?date=22-12-2026&direction=WToJ');
    expect(schedules.expect.test('/schedules')).toBe(true);
    expect(schedules.healthy).toBe('[data-testid="slot"]');
  });

  it('measures the empty day as its own case, after telling the mock zinc to sell nothing that day', async () => {
    // Arrange
    const { PAGES } = (await import(script)) as { PAGES: Record<string, Page> };
    // Act
    const empty = PAGES['schedules-empty'];
    // Assert: another day than the cases that need departures, the mascot on the page, the mock's hook for that day
    expect(pathOf(empty)).toBe('/schedules?date=21-12-2026&direction=WToJ');
    expect(empty.expect.test('/schedules')).toBe(true);
    expect(empty.healthy).toBe('[data-mood="sleepy"] img');
    expect(empty.mock?.post).toBe('/__mock/schedule/empty');
    expect(empty.mock?.body()).toEqual({ date: '21-12-2026' });
    // and it has a budget, so the job fails when the mascot is a late largest paint again
    expect(budgets['schedules-empty']['slow4g/phone/cold'].lcp).toBe(2500);
  });

  it('opens the same days when the run crosses midnight in Singapore', async () => {
    // Arrange: the script has read the clock half a minute before midnight
    const { PAGES } = (await import(script)) as { PAGES: Record<string, Page> };
    // Act: the run is still going half a minute later, and it is the next day
    vi.setSystemTime(AFTER_MIDNIGHT);
    // Assert: the page still opens the day the mock was told to empty (a day counted from the new "now" would have
    // departures, and every load would fail as "not the healthy page")
    expect(pathOf(PAGES.schedules)).toBe('/schedules?date=22-12-2026&direction=WToJ');
    expect(pathOf(PAGES['schedules-empty'])).toBe('/schedules?date=21-12-2026&direction=WToJ');
    expect(PAGES['schedules-empty'].mock?.body()).toEqual({ date: '21-12-2026' });
  });
});
