import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import ms from './locales/ms.json';
import zh from './locales/zh.json';

// In ICU MessageFormat (next-intl) an ASCII apostrophe before '{' starts a
// quoted literal, so "Added tag '{role}'" renders a literal {role}. Catalogs
// must use typographic quotes (‘{role}’) or '' instead.
function leaves(node: unknown, path: string[] = []): [string, string][] {
  if (typeof node === 'string') return [[path.join('.'), node]];
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));
  return [];
}

describe.each([
  ['en', en],
  ['ms', ms],
  ['zh', zh],
])('%s catalog', (_, catalog) => {
  it('never escapes a placeholder with an ASCII apostrophe', () => {
    // Arrange: the table row (the whole catalog) is the arrangement
    // Act
    const bad = leaves(catalog).filter(([, msg]) => /(^|[^'])'\{/.test(msg));
    // Assert
    expect(bad).toEqual([]);
  });

  it('does not mention Descope (auth is Logto)', () => {
    // Arrange: the table row (the whole catalog) is the arrangement
    // Act
    const mentions = leaves(catalog).filter(([, msg]) => /descope/i.test(msg));
    // Assert
    expect(mentions).toEqual([]);
  });
});
