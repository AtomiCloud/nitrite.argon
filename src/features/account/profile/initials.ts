/**
 * The two letters on the avatar: the first letter of the first and of the last word ("Mock Traveller" → "MT").
 * One word gives its first two letters ("mock" → "MO"); nothing gives "?" (Mobbin ref: Klook account header).
 */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  const chars = (w: string) => Array.from(w);
  if (words.length === 1) return chars(words[0]!).slice(0, 2).join('').toUpperCase();
  return (chars(words[0]!)[0]! + chars(words[words.length - 1]!)[0]!).toUpperCase();
}
