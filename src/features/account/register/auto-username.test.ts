import { describe, expect, it } from 'vitest';
import { baseUsername, sanitizeUsername, usernameCandidates } from './auto-username';
import { usernameErrors } from './username';

describe('sanitizeUsername', () => {
  it.each([
    ['Tan Ah Kow', 'tan-ah-kow'],
    ['  tan.ah_kow  ', 'tan-ah-kow'],
    ['Zoë Müller', 'zoe-muller'],
    ['--tan--', 'tan'],
    ['123tan', 'tan'],
    ['9-8-7 lim', 'lim'],
    ['Tan!!!Ah', 'tan-ah'],
    ['tan-', 'tan'],
  ])('%s -> %s', (raw, expected) => {
    // Arrange / Act
    const out = sanitizeUsername(raw);
    // Assert
    expect(out).toBe(expected);
    expect(usernameErrors(out)).toEqual([]);
  });

  it.each(['', null, undefined, '   ', '12345', '王小明', '---'])('gives nothing for %s', raw => {
    // Arrange / Act / Assert
    expect(sanitizeUsername(raw)).toBe('');
  });

  it('caps the length without leaving a trailing dash', () => {
    // Arrange
    const raw = `${'a'.repeat(31)}-b-c`;
    // Act
    const out = sanitizeUsername(raw);
    // Assert
    expect(out.length).toBeLessThanOrEqual(32);
    expect(out.endsWith('-')).toBe(false);
    expect(usernameErrors(out)).toEqual([]);
  });
});

describe('baseUsername', () => {
  it('prefers the display name, then the email, then a neutral word', () => {
    // Arrange / Act / Assert
    expect(baseUsername({ name: 'Tan Ah Kow', email: 'x@y.io' })).toBe('tan-ah-kow');
    expect(baseUsername({ name: null, email: 'Lim.Mei+tag@example.com' })).toBe('lim-mei');
    expect(baseUsername({ name: '王小明', email: 'wang@example.com' })).toBe('wang');
    expect(baseUsername({ name: '王小明', email: '123@example.com' })).toBe('seal');
    expect(baseUsername({})).toBe('seal');
  });
});

describe('usernameCandidates', () => {
  it('starts with the base, then numbered, then one random suffix, all valid', () => {
    // Arrange / Act
    const c = usernameCandidates('tan', { numbered: 3, random: () => 'a1b2' });
    // Assert
    expect(c).toEqual(['tan', 'tan-2', 'tan-3', 'tan-a1b2']);
    for (const name of c) expect(usernameErrors(name)).toEqual([]);
  });

  it('never offers a name that breaks the rule', () => {
    // Arrange / Act: a random part that starts the suffix with a dash would double it
    const c = usernameCandidates('tan', { numbered: 2, random: () => '-x' });
    // Assert
    for (const name of c) expect(usernameErrors(name)).toEqual([]);
  });
});
