import { describe, expect, it } from 'vitest';
import { CalendarDate } from '@internationalized/date';
import { defaultStart, fromIso, isoDate, ladderMatches, statsQuery } from './query';

const defaults = { from: '01-11-2026', to: '13-12-2026' };
const milestone = (date: string) => ({ id: date, label: date, date, createdAt: '2026-01-01T00:00:00Z' });
describe('statistics URL state', () => {
  it('uses resolved milestone defaults and accepts the legacy demand tab', () => {
    expect(statsQuery(new URLSearchParams('tab=queueDepth'), defaults)).toMatchObject({
      ...defaults,
      tab: 'demand',
      def: 'refund',
      mode: 'per',
    });
  });
  it('rejects impossible dates, unknown dimensions and invalid times', () => {
    expect(
      statsQuery(
        new URLSearchParams(
          'from=31-02-2026&to=nope&dir=invalid&day=funday&time=24:00&dlv=bad&priority=admin&mode=bad',
        ),
        defaults,
      ),
    ).toMatchObject({ ...defaults, dir: '', day: '', time: '', dlv: '', priority: '', mode: 'per' });
  });
  it('normalizes departure times and retains every supported filter', () => {
    expect(
      statsQuery(
        new URLSearchParams(
          'tab=matrix&dir=WToJ&day=Monday&time=09:30&bucket=24h&demand=10-20&priority=priority&def=refundCancel&mode=ge',
        ),
        defaults,
      ),
    ).toMatchObject({
      tab: 'matrix',
      dir: 'WToJ',
      day: 'Monday',
      time: '09:30:00',
      bucket: '24h',
      demand: '10-20',
      priority: 'priority',
      def: 'refundCancel',
      mode: 'ge',
    });
  });
  it('selects the newest non-future milestone independent of server ordering', () => {
    expect(
      defaultStart(['01-01-2027', '01-10-2026', '01-12-2026'].map(milestone), new CalendarDate(2026, 12, 13)),
    ).toBe('01-12-2026');
  });
  it('falls back to ninety Singapore calendar days when no eligible milestone exists', () => {
    expect(defaultStart([milestone('01-01-2027'), milestone('31-02-2026')], new CalendarDate(2026, 12, 13))).toBe(
      '14-09-2026',
    );
  });
  it('round-trips browser date fields and rejects date overflow', () => {
    expect(fromIso('2026-12-13')).toBe('13-12-2026');
    expect(isoDate('13-12-2026')).toBe('2026-12-13');
    expect(fromIso('2026-02-31')).toBe('');
  });
});
describe('cumulative bucket filters', () => {
  const ladder = ['short', 'medium', 'long'];
  it.each([
    ['short', 'medium', 'per', false],
    ['medium', 'medium', 'per', true],
    ['short', 'medium', 'le', true],
    ['long', 'medium', 'le', false],
    ['long', 'medium', 'ge', true],
    ['short', 'medium', 'ge', false],
    [null, 'medium', 'ge', false],
    ['unknown', 'medium', 'le', false],
  ])('matches %s against %s in %s mode', (value, selection, mode, expected) => {
    expect(ladderMatches(value as string | null, selection as string, ladder, mode as string)).toBe(expected);
  });
});
