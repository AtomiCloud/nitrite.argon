import { describe, expect, it } from 'vitest';

/**
 * What the performance gate opens (`PAGES` in scripts/perf/measure.mjs). The script is plain JavaScript with no
 * types, so it is imported through a variable path and only what this test reads is typed here.
 */
const script = new URL('../../scripts/perf/measure.mjs', import.meta.url).href;
type Page = { path: string | (() => string); expect: RegExp; ready: string; healthy?: string };

/** A Singapore day `n` days ahead, dd-MM-yyyy, as the app's URLs write it. */
const singaporeDay = (n: number) => {
  const [y, m, d] = new Date(Date.now() + 8 * 3600e3 + n * 86400e3).toISOString().slice(0, 10).split('-');
  return `${d}-${m}-${y}`;
};

describe('the performance gate', () => {
  it('opens Purchase Tickets three days ahead and counts only a page that shows a departure', async () => {
    // Arrange
    const { PAGES } = (await import(script)) as { PAGES: Record<string, Page> };
    // Act
    const schedules = PAGES.schedules;
    const path = typeof schedules.path === 'function' ? schedules.path() : schedules.path;
    // Assert: a bare /schedules is today, and after today's last departure it is the empty state, whose
    // illustration was the largest paint (4.3 s) on 2026-12-19 at 19:26 Singapore time and failed every branch
    expect(path).toBe(`/schedules?date=${singaporeDay(3)}&direction=WToJ`);
    expect(schedules.expect.test('/schedules')).toBe(true);
    expect(schedules.healthy).toBe('[data-testid="slot"]');
  });
});
