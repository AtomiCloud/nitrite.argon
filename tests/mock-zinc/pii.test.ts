import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs module (the mock server is not typed)
import { maskEmail, maskName, maskPassport, maskPhone } from './pii.mjs';

/**
 * The mask formats are CONTRACT v1 shared with zinc. These tables are copied 1:1 from zinc's
 * UnitTest/Pii/PiiMaskTests.cs (AtomiCloud/nitrite.zinc PR 36, head 4ad68b6), so the e2e specs prove the formats the real API
 * returns. Pure, stable, unicode-safe, never throwing.
 */
const NAMES: [string | null, string][] = [
  ['LIM MEI LING', 'LIM M** L***'],
  ['TAN AH KOW', 'TAN A* K**'],
  ['Alice', 'A****'],
  ['Al', 'A***'],
  ['A', 'A***'],
  ['  LIM   MEI  ', 'LIM M**'],
  ['LIM\tMEI\nLING', 'LIM M** L***'],
  ['LIM A B', 'LIM * *'],
  ['TAN J', 'TAN *'],
  ['LIM M', 'LIM *'],
  ['LIM MEI LING TAN', 'LIM M** L*** T**'],
  ['陈 大文', '陈 大*'],
  ['陈大文', '陈***'],
  ['JOSÉ GARCÍA', 'JOSÉ G*****'],
  ['𝔸𝔹 𝕮𝕯𝕰', '𝔸𝔹 𝕮**'],
  ['émile DUPONT', 'émile D*****'],
  [null, ''],
  ['', ''],
  ['   ', ''],
];
const PASSPORTS: [string | null, string][] = [
  ['E7612341B', 'E76****1B'],
  ['A1234567', 'A12***67'],
  ['P123456', 'P12**56'],
  ['ABC123', 'ABC*23'],
  ['AB123', 'A****'],
  ['AB', 'A*'],
  ['A', 'A*'],
  ['  E7612341B  ', 'E76****1B'],
  ['護照12345678', '護照1*****78'],
  [null, ''],
  ['', ''],
  ['   ', ''],
];
const EMAILS: [string | null, string][] = [
  ['john@example.com', 'j***@e***.com'],
  ['JOHN.DOE@Example.Co.UK', 'J***@E***.UK'],
  ['a@b.io', 'a***@b***.io'],
  ['  john@example.com  ', 'j***@e***.com'],
  ['user+tag@mail.example.org', 'u***@m***.org'],
  ['john@localhost', 'j***@l***'],
  ['李雷@例子.中国', '李***@例***.中国'],
  ['not-an-email', 'n***'],
  ['@example.com', '@***'],
  ['john@', 'j***'],
  ['john@exa_mple.com', 'j***@***'],
  ['john@example..com', 'j***@***'],
  ['john@.com', 'j***@***'],
  ['john@-x.com', 'j***@***'],
  ['john@..', 'j***@***'],
  [null, ''],
  ['', ''],
  ['   ', ''],
];
const PHONES: [string | null, string][] = [
  ['+6591234567', '+659*****67'],
  ['+65 9123 4567', '+659*****67'],
  ['+60-12-3456789', '+601******89'],
  ['91234567', '******67'],
  ['(65) 9123-4567', '********67'],
  ['+1234567', '+123**67'],
  ['+12345', '+1**45'],
  ['12345', '***45'],
  ['1234', '****'],
  ['+12', '+**'],
  ['+', '+'],
  ['ab123456', '******56'],
  [null, ''],
  ['', ''],
  ['  ', ''],
];

describe.each([
  ['maskName', maskName, NAMES],
  ['maskPassport', maskPassport, PASSPORTS],
  ['maskEmail', maskEmail, EMAILS],
  ['maskPhone', maskPhone, PHONES],
] as const)('%s', (_n, mask, table) => {
  it.each(table)('masks %j as %j', (input, expected) => {
    // Arrange / Act
    const out = mask(input);
    // Assert
    expect(out).toBe(expected);
  });

  it('is stable, and does not throw on garbage', () => {
    // Arrange
    const garbage = ['\ud800', '\udc00abc', 'a\u0000b c\u0000d', '@@@@', '++++++', '....', undefined, 42, {}];
    // Act / Assert
    for (const g of garbage) expect(() => mask(g)).not.toThrow();
    expect(mask('LIM MEI LING')).toBe(mask('LIM MEI LING'));
  });
});

describe('hidden characters leave no trace', () => {
  it('replaces them, never moves or hashes them', () => {
    expect(maskPassport('E7612341B')).toBe(maskPassport('E76AAAA1B'));
    expect(maskName('LIM MEI LING')).toBe(maskName('LIM MAX LAND'));
    expect(maskEmail('john@example.com')).toBe(maskEmail('jack@elephant.com'));
    expect(maskPhone('+6591234567')).toBe(maskPhone('+6599999967'));
  });

  it('masks a very long name without trouble', () => {
    const out = maskName(Array.from({ length: 5000 }, () => 'ABCDEFGHIJ').join(' '));
    expect(out.startsWith('ABCDEFGHIJ A*********')).toBe(true);
  });
});
