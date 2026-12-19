import { describe, expect, it } from 'vitest';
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

/** A Singapore day `n` days ahead, dd-MM-yyyy, as the app's URLs write it. */
const singaporeDay = (n: number) => {
  const [y, m, d] = new Date(Date.now() + 8 * 3600e3 + n * 86400e3).toISOString().slice(0, 10).split('-');
  return `${d}-${m}-${y}`;
};

const pathOf = (page: Page) => (typeof page.path === 'function' ? page.path() : page.path);

describe('the performance gate', () => {
  it('opens Purchase Tickets three days ahead and counts only a page that shows a departure', async () => {
    // Arrange
    const { PAGES } = (await import(script)) as { PAGES: Record<string, Page> };
    // Act
    const schedules = PAGES.schedules;
    // Assert: a bare /schedules is today, and after today's last departure it is the empty state, whose
    // illustration was the largest paint (4.3 s) on 2026-12-19 at 19:26 Singapore time and failed every branch
    expect(pathOf(schedules)).toBe(`/schedules?date=${singaporeDay(3)}&direction=WToJ`);
    expect(schedules.expect.test('/schedules')).toBe(true);
    expect(schedules.healthy).toBe('[data-testid="slot"]');
  });

  it('measures the empty day as its own case, after telling the mock zinc to sell nothing that day', async () => {
    // Arrange
    const { PAGES } = (await import(script)) as { PAGES: Record<string, Page> };
    // Act
    const empty = PAGES['schedules-empty'];
    // Assert: another day than the cases that need departures, the mascot on the page, the mock's hook for that day
    expect(pathOf(empty)).toBe(`/schedules?date=${singaporeDay(2)}&direction=WToJ`);
    expect(empty.expect.test('/schedules')).toBe(true);
    expect(empty.healthy).toBe('[data-mood="sleepy"] img');
    expect(empty.mock?.post).toBe('/__mock/schedule/empty');
    expect(empty.mock?.body()).toEqual({ date: singaporeDay(2) });
    // and it has a budget, so the job fails when the mascot is a late largest paint again
    expect(budgets['schedules-empty']['slow4g/phone/cold'].lcp).toBe(2500);
  });
});
