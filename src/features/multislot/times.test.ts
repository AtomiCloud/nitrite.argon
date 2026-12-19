import { describe, expect, it } from 'vitest';
import {
  buildChips,
  groupTogether,
  multiSlotOffer,
  partyGroups,
  resolveParty,
  setGroupTogether,
  sortedTimes,
  timesOverlap,
  tripTimes,
} from './times';

const pax = (n: string) => ({ passportNumber: n });
const trip = (id: string, passport: string, time = '09:00:00', alt: string[] = ['08:30:00', '09:30:00']) => ({
  id,
  date: '11-03-2027',
  direction: 'WToJ',
  time,
  alternativeTimes: alt,
  passenger: pax(passport),
  together: undefined as boolean | undefined,
});

describe('multiSlotOffer', () => {
  it('is hidden while zinc has it off or leaves no room for an extra time', () => {
    // Arrange + Act + Assert
    expect(multiSlotOffer({ multiSlot: false, partyTogether: false, maxSlotsPerLine: 0 })).toBeNull();
    expect(multiSlotOffer({ multiSlot: true, partyTogether: false, maxSlotsPerLine: 1 })).toBeNull();
    expect(multiSlotOffer({ multiSlot: true, partyTogether: true, maxSlotsPerLine: 3 })).toEqual({
      max: 3,
      party: true,
    });
  });
});

describe('trip times', () => {
  it('lists the own time first and shows them earliest first', () => {
    // Arrange
    const t = trip('a', 'K1');
    // Act + Assert
    expect(tripTimes(t)).toEqual(['09:00:00', '08:30:00', '09:30:00']);
    expect(sortedTimes(t)).toEqual(['08:30:00', '09:00:00', '09:30:00']);
  });

  it('overlaps on any shared departure, never across dates or directions', () => {
    // Arrange
    const a = trip('a', 'K1');
    // Act + Assert
    expect(timesOverlap(a, { ...trip('b', 'K1', '09:30:00', []) })).toBe(true);
    expect(timesOverlap(a, { ...trip('b', 'K1', '18:00:00', []) })).toBe(false);
    expect(timesOverlap(a, { ...trip('b', 'K1', '09:30', []) })).toBe(true);
    expect(timesOverlap(a, { ...trip('b', 'K1', '09:30:00', []), date: '12-03-2027' })).toBe(false);
    expect(timesOverlap(a, { ...trip('b', 'K1', '09:30:00', []), direction: 'JToW' })).toBe(false);
  });
});

describe('party groups', () => {
  it('groups only passengers on the same date, direction and time set', () => {
    // Arrange
    const lines = [
      trip('a', 'K1'),
      trip('b', 'K2', '08:30:00', ['09:00:00', '09:30:00']),
      trip('c', 'K3', '10:00:00', ['10:30:00']),
      trip('d', 'K4', '12:00:00', []),
    ];
    // Act
    const groups = partyGroups(lines);
    // Assert
    expect(groups.map(g => g.map(l => l.id))).toEqual([['a', 'b']]);
  });

  it('needs two different passengers: the same passport twice is not a party', () => {
    // Arrange + Act + Assert
    expect(partyGroups([trip('a', 'K1'), trip('b', ' k1 ')])).toEqual([]);
  });

  it('sends together:true only for a group whose switch is on, and only while zinc offers it', () => {
    // Arrange
    const lines = [trip('a', 'K1'), trip('b', 'K2'), trip('c', 'K3', '12:00:00', [])];
    // Act
    const on = resolveParty(lines, true);
    const off = resolveParty(setGroupTogether(lines, partyGroups(lines)[0], false), true);
    const disabled = resolveParty(lines, false);
    // Assert
    expect(on.map(l => l.together)).toEqual([true, true, undefined]);
    expect(off.map(l => l.together)).toEqual([undefined, undefined, undefined]);
    expect(disabled.map(l => l.together)).toEqual([undefined, undefined, undefined]);
  });

  it('is pre-ticked: a group is together until somebody switched it off', () => {
    // Arrange
    const g = [trip('a', 'K1'), trip('b', 'K2')];
    // Act + Assert
    expect(groupTogether(g)).toBe(true);
    expect(groupTogether(setGroupTogether(g, g, false))).toBe(false);
  });
});

describe('buildChips', () => {
  const prices = [
    { time: '08:30:00', final: 12 },
    { time: '09:00:00', final: 12 },
    { time: '09:30:00', final: 10.8 },
    { time: '18:00:00', final: 14 },
  ];

  it('leaves out the own time, disables a different price and keeps the rest pickable', () => {
    // Arrange
    const times = ['08:30:00', '09:00:00', '09:30:00', '18:00:00'];
    // Act
    const { chips, ownPrice } = buildChips({ ownTime: '09:00:00', times, prices });
    // Assert
    expect(ownPrice).toBe(12);
    expect(chips.map(c => [c.time, c.state])).toEqual([
      ['08:30:00', 'ok'],
      ['09:30:00', 'different'],
      ['18:00:00', 'different'],
    ]);
  });

  it('marks a time whose price never came back as unknown, never as pickable', () => {
    // Arrange + Act
    const { chips } = buildChips({ ownTime: '09:00:00', times: ['08:30:00', '10:00:00'], prices });
    // Assert
    expect(chips.find(c => c.time === '10:00:00')).toMatchObject({ state: 'unknown', price: null });
  });

  it("uses the page's own price when it has one", () => {
    // Arrange + Act
    const { chips } = buildChips({ ownTime: '07:00:00', times: ['08:30:00'], prices, ownPrice: 12 });
    // Assert
    expect(chips[0].state).toBe('ok');
  });
});

describe('one together group per payment', () => {
  it('keeps only the first group together (zinc: the together lines of a submit share one time set)', () => {
    // Arrange: two eligible groups
    const lines = [
      trip('a', 'K1'),
      trip('b', 'K2'),
      trip('c', 'K3', '12:00:00', ['14:00:00']),
      trip('d', 'K4', '12:00:00', ['14:00:00']),
    ];
    // Act
    const sent = resolveParty(lines, true);
    // Assert
    expect(partyGroups(lines)).toHaveLength(2);
    expect(sent.map(l => l.together)).toEqual([true, true, undefined, undefined]);
    // the sent together lines share one date, direction and time set
    expect(new Set(sent.filter(l => l.together).map(l => sortedTimes(l).join()))).toHaveLength(1);
  });

  it('switching the first group off sends nobody together, the second group is not promoted', () => {
    // Arrange
    const lines = [
      trip('a', 'K1'),
      trip('b', 'K2'),
      trip('c', 'K3', '12:00:00', ['14:00:00']),
      trip('d', 'K4', '12:00:00', ['14:00:00']),
    ];
    const off = setGroupTogether(lines, partyGroups(lines)[0], false);
    // Act + Assert
    expect(resolveParty(off, true).map(l => l.together)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('caps the picker at 3 times in all', () => {
    // Arrange + Act + Assert
    expect(multiSlotOffer({ multiSlot: true, partyTogether: false, maxSlotsPerLine: 3 })?.max).toBe(3);
    expect(multiSlotOffer({ multiSlot: true, partyTogether: false, maxSlotsPerLine: 3 })).toEqual({
      max: 3,
      party: false,
    });
  });
});
