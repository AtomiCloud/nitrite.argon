import { describe, expect, it } from 'vitest';
import type { PassengerSummary } from './model';
import { filterPassengers, nextIndex } from './passenger-search';

const p = (id: string, fullName: string): PassengerSummary => ({
  id,
  fullName,
  gender: 'M',
  passportNumber: 'K1234567',
  passportExpiry: null,
});
const list = [p('1', 'LIM MEI LING'), p('2', 'TAN AH KOW'), p('3', 'TAN MEI HUA')];

describe('filterPassengers', () => {
  it('returns everyone when nothing is typed', () => {
    expect(filterPassengers(list, '')).toEqual(list);
    expect(filterPassengers(list, '   ')).toEqual(list);
  });

  it('matches any case, any part of the name', () => {
    expect(filterPassengers(list, 'ling').map(x => x.id)).toEqual(['1']);
    expect(filterPassengers(list, 'Tan').map(x => x.id)).toEqual(['2', '3']);
  });

  it('needs every typed word, in any order', () => {
    expect(filterPassengers(list, 'mei tan').map(x => x.id)).toEqual(['3']);
  });

  it('returns nobody when nothing matches', () => {
    expect(filterPassengers(list, 'zzz')).toEqual([]);
  });
});

describe('nextIndex', () => {
  it('moves down and up, wrapping at the ends', () => {
    expect(nextIndex(-1, 'ArrowDown', 3)).toBe(0);
    expect(nextIndex(2, 'ArrowDown', 3)).toBe(0);
    expect(nextIndex(-1, 'ArrowUp', 3)).toBe(2);
    expect(nextIndex(0, 'ArrowUp', 3)).toBe(2);
    expect(nextIndex(2, 'ArrowUp', 3)).toBe(1);
  });

  it('jumps to the ends with Home / End', () => {
    expect(nextIndex(1, 'Home', 3)).toBe(0);
    expect(nextIndex(1, 'End', 3)).toBe(2);
  });

  it('has nowhere to go with no options', () => {
    expect(nextIndex(0, 'ArrowDown', 0)).toBe(-1);
  });
});
