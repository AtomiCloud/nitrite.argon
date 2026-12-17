import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('initials', () => {
  it('uses the first and last initial of a full name', () => {
    // arrange
    const name = 'Mock Traveller';
    // act
    const result = initials(name);
    // assert
    expect(result).toBe('MT');
  });

  it('skips middle names', () => {
    expect(initials('Tan Ah Kow')).toBe('TK');
  });

  it('uses the first two letters of a single word', () => {
    expect(initials('mock')).toBe('MO');
  });

  it('splits a username on dots and dashes', () => {
    expect(initials('mock-traveller')).toBe('MT');
  });

  it('falls back to a question mark for an empty name', () => {
    expect(initials('   ')).toBe('?');
  });

  it('handles a Chinese name without cutting a character in half', () => {
    expect(initials('王小明')).toBe('王小');
  });
});
