import { describe, expect, it } from 'vitest';
import { USERNAME_MAX, usernameErrors } from './username';

describe('usernameErrors', () => {
  it.each(['a', 'ab', 'a1', 'tan-ah-kow', 'a-b-c', 'x9', 'snatcher-seal-2'])('accepts %s', name => {
    expect(usernameErrors(name)).toEqual([]);
  });

  it('rejects the empty name with every rule that sees it', () => {
    expect(usernameErrors('')).toEqual(['minLength', 'charset', 'startEnd']);
  });

  it('rejects uppercase and symbols with the charset rule', () => {
    expect(usernameErrors('Tan')).toContain('charset');
    expect(usernameErrors('tan_ah')).toContain('charset');
    expect(usernameErrors('tan ah')).toContain('charset');
    expect(usernameErrors('tan.ah')).toContain('charset');
  });

  it('requires a leading letter', () => {
    expect(usernameErrors('1abc')).toEqual(['startEnd']);
    expect(usernameErrors('-abc')).toEqual(['startEnd']);
  });

  it('forbids trailing and doubled dashes', () => {
    expect(usernameErrors('abc-')).toEqual(['startEnd']);
    expect(usernameErrors('a--b')).toEqual(['startEnd']);
  });

  it('caps the length at 256', () => {
    expect(usernameErrors('a'.repeat(USERNAME_MAX))).toEqual([]);
    expect(usernameErrors('a'.repeat(USERNAME_MAX + 1))).toEqual(['maxLength']);
  });

  it('puts the first-shown error in argon order', () => {
    expect(usernameErrors('ABC-')[0]).toBe('charset');
  });
});
